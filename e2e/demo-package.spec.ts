import { randomBytes } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, type APIRequestContext, type BrowserContext, type Page } from "@playwright/test";

type Session = { userId: string; sessionToken: string };

async function createSession(request: APIRequestContext, role: "member" | "staff"): Promise<Session> {
  const userId = `user_${randomBytes(8).toString("hex")}`;
  const created = await request.post("/api/e2e/session", { data: { userId, role } });
  expect(created.ok()).toBeTruthy();
  const { sessionToken } = (await created.json()) as { sessionToken: string };
  return { userId, sessionToken };
}

async function applySession(context: BrowserContext, sessionToken: string) {
  const secure = process.env.NODE_ENV === "production";
  await context.clearCookies();
  await context.addCookies([
    {
      name: secure ? "__Secure-authjs.session-token" : "authjs.session-token",
      value: sessionToken,
      url: "http://127.0.0.1:3000",
      httpOnly: true,
      secure,
      sameSite: "Lax",
    },
  ]);
}

async function json(response: Awaited<ReturnType<Page["request"]["get"]>>) {
  expect(response.ok(), await response.text()).toBeTruthy();
  return response.json();
}

test("the owner and project manager check off a complete demo package", async ({ page, request }) => {
  test.setTimeout(360_000);
  const staff = await createSession(request, "staff");
  const author = await createSession(request, "member");
  const rater = await createSession(request, "member");
  let previous: { minRatings: number; minAverage: number } | null = null;
  const title = `Demo ${randomBytes(4).toString("hex")}`;
  const dir = mkdtempSync(join(tmpdir(), "musical-demo-"));
  const pdf = join(dir, "melody.pdf");
  const audio = join(dir, "demo.mp3");
  writeFileSync(pdf, "%PDF-1.1\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
  writeFileSync(audio, Buffer.from([0xff, 0xfb, 0x90, 0x00]));
  try {
    await applySession(page.context(), staff.sessionToken);
    previous = (await json(await page.request.get("/api/bff/platform/rating-thresholds"))) as { minRatings: number; minAverage: number };
    expect((await page.request.put("/api/bff/platform/rating-thresholds", { data: { minRatings: 1, minAverage: 4 } })).ok()).toBeTruthy();

    await applySession(page.context(), author.sessionToken);
    const { pitch } = (await json(await page.request.post("/api/bff/pitches", { data: { title } }))) as { pitch: { id: string } };
    expect((await page.request.post(`/api/bff/pitches/${pitch.id}/publish`)).ok()).toBeTruthy();
    await applySession(page.context(), rater.sessionToken);
    expect((await page.request.put(`/api/bff/pitches/${pitch.id}/rating`, { data: { score: 5 } })).ok()).toBeTruthy();
    await applySession(page.context(), staff.sessionToken);
    expect(
      (
        await page.request.put(`/api/bff/staff/pitches/${pitch.id}/decision`, {
          data: { score: 4, decision: "greenlit", tosCompliant: true, comment: "Ready" },
        })
      ).ok(),
    ).toBeTruthy();
    const { project } = (await json(
      await page.request.post(`/api/bff/staff/pitches/${pitch.id}/sponsor`, { data: { projectManagerUserId: staff.userId } }),
    )) as { project: { id: string; slug: string } };

    expect(
      (
        await page.request.post(`/api/bff/lab-projects/${project.id}/needs`, {
          data: { category: "music", title: "Arranging", fulfillment: "paid", quantity: 1, unit: "hour", rateCents: 5000, providerUserId: rater.userId },
        })
      ).ok(),
    ).toBeTruthy();
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/milestones`, { data: { title: "Demo funds", kind: "funding" } })).ok()).toBeTruthy();
    expect((await page.request.put(`/api/bff/lab-projects/${project.id}/campaign`, { data: { story: "Help us record the demo." } })).ok()).toBeTruthy();
    const { package: offer } = (await json(
      await page.request.post(`/api/bff/lab-projects/${project.id}/campaign/packages`, {
        data: { name: "Tickets for two", priceCents: 5000, inventory: 2, perks: [{ type: "tickets", quantity: 2 }] },
      }),
    )) as { package: { id: string } };
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/campaign/publish`)).ok()).toBeTruthy();

    await applySession(page.context(), rater.sessionToken);
    expect((await page.request.post(`/api/bff/campaigns/${project.slug}/pledges`, { data: { packageId: offer.id } })).ok()).toBeTruthy();
    await applySession(page.context(), staff.sessionToken);
    const campaign = (await json(await page.request.get(`/api/bff/lab-projects/${project.id}/campaign`))) as {
      campaign: { pledged: Array<{ id: string }> };
    };
    expect(
      (await page.request.post(`/api/bff/staff/contributions/${campaign.campaign.pledged[0].id}/paid`, { data: { reference: "zeffy-demo" } })).ok(),
    ).toBeTruthy();
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/campaign/confirm-providers`)).ok()).toBeTruthy();
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/campaign/open-demo`)).ok()).toBeTruthy();

    const { act } = (await json(await page.request.post(`/api/bff/lab-projects/${project.id}/acts`, { data: { title: "Act 1" } }))) as { act: { id: string } };
    const { scene } = (await json(
      await page.request.post(`/api/bff/lab-projects/${project.id}/acts/${act.id}/scenes`, { data: { title: "Opening" } }),
    )) as { scene: { id: string } };
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/songs`, { data: { sceneId: scene.id, title: "Verse" } })).ok()).toBeTruthy();

    await page.goto(`/app/lab-projects/${project.id}/demo`);
    const demo = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Demo package" }) });
    await expect(demo.getByRole("heading", { name: "Verse" })).toBeVisible({ timeout: 45_000 });

    const book = demo.locator("form").filter({ has: page.getByRole("heading", { name: "Book" }) });
    await book.getByLabel("Book file").setInputFiles(pdf);
    await book.getByRole("button", { name: "Upload book" }).click();
    await expect(book.getByText("Saved Book as human")).toBeVisible({ timeout: 45_000 });

    const melody = demo.locator("form").filter({ has: page.getByRole("heading", { name: "Melody sheet" }) });
    await melody.getByLabel("Melody sheet for this song").setInputFiles(pdf);
    await melody.getByRole("button", { name: "Upload melody sheet" }).click();
    await expect(melody.getByText("Saved Melody sheet as human")).toBeVisible({ timeout: 45_000 });

    const recording = demo.locator("form").filter({ has: page.getByRole("heading", { name: "Demo recording" }) });
    await recording.getByLabel("Authorship").selectOption("ai_demo");
    await recording.getByLabel("Demo recording for this song").setInputFiles(audio);
    await recording.getByRole("button", { name: "Upload demo recording" }).click();
    await expect(recording.getByText("Saved Demo recording as AI demo")).toBeVisible({ timeout: 45_000 });

    const backing = demo.locator("form").filter({ has: page.getByRole("heading", { name: "Backing track" }) });
    await backing.getByLabel("Backing track for this song").setInputFiles(audio);
    await backing.getByRole("button", { name: "Upload backing track" }).click();
    await expect(backing.getByText("Saved Backing track as human")).toBeVisible({ timeout: 45_000 });

    await applySession(page.context(), author.sessionToken);
    await page.goto(`/app/lab-projects/${project.id}/demo`);
    const owner = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Demo package" }) });
    await owner.getByRole("button", { name: "Accept as owner" }).click();
    await expect(owner.getByText("Owner accepted")).toBeVisible({ timeout: 45_000 });

    await applySession(page.context(), staff.sessionToken);
    await page.goto(`/app/lab-projects/${project.id}/demo`);
    const manager = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Demo package" }) });
    await manager.getByRole("button", { name: "Accept as project manager" }).click();
    await expect(manager.getByText("Demo vetting")).toBeVisible({ timeout: 45_000 });
    await expect(manager.getByText("Being Vetted")).toBeVisible();
  } finally {
    if (previous) {
      await applySession(page.context(), staff.sessionToken);
      await page.request.put("/api/bff/platform/rating-thresholds", { data: previous });
    }
    await request.delete("/api/e2e/session", { data: { userId: staff.userId } });
    await request.delete("/api/e2e/session", { data: { userId: author.userId } });
    await request.delete("/api/e2e/session", { data: { userId: rater.userId } });
  }
});
