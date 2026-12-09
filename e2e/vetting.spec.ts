import { randomBytes } from "node:crypto";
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

async function upload(page: Page, projectId: string, fields: Record<string, string>, file: { name: string; mimeType: string; buffer: Buffer }) {
  const response = await page.request.post(`/api/bff/lab-projects/${projectId}/demo-slots`, {
    multipart: { file, ...fields },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
}

test("members review the demo and both leads move the project into beta prep", async ({ page, request }) => {
  test.setTimeout(420_000);
  const staff = await createSession(request, "staff");
  const author = await createSession(request, "member");
  const rater = await createSession(request, "member");
  let previous: { minRatings: number; minAverage: number } | null = null;
  const title = `Vet ${randomBytes(4).toString("hex")}`;
  const pdf = Buffer.from("%PDF-1.1\n%%EOF\n");
  const audio = Buffer.from([0xff, 0xfb, 0x90, 0x00]);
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
      (await page.request.post(`/api/bff/staff/contributions/${campaign.campaign.pledged[0].id}/paid`, { data: { reference: "zeffy-vet" } })).ok(),
    ).toBeTruthy();
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/campaign/confirm-providers`)).ok()).toBeTruthy();
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/campaign/open-demo`)).ok()).toBeTruthy();
    const { act } = (await json(await page.request.post(`/api/bff/lab-projects/${project.id}/acts`, { data: { title: "Act 1" } }))) as { act: { id: string } };
    const { scene } = (await json(
      await page.request.post(`/api/bff/lab-projects/${project.id}/acts/${act.id}/scenes`, { data: { title: "Opening" } }),
    )) as { scene: { id: string } };
    const { song } = (await json(
      await page.request.post(`/api/bff/lab-projects/${project.id}/songs`, { data: { sceneId: scene.id, title: "Verse" } }),
    )) as { song: { id: string } };
    await upload(page, project.id, { slot: "book", label: "Book", authorship: "human" }, { name: "book.pdf", mimeType: "application/pdf", buffer: pdf });
    await upload(page, project.id, { slot: "melody_sheet", songId: song.id, label: "Melody", authorship: "human" }, { name: "melody.pdf", mimeType: "application/pdf", buffer: pdf });
    await upload(page, project.id, { slot: "demo_audio", songId: song.id, label: "Vocal", authorship: "ai_demo" }, { name: "demo.mp3", mimeType: "audio/mpeg", buffer: audio });
    await upload(page, project.id, { slot: "backing_track", songId: song.id, label: "Band", authorship: "human" }, { name: "band.mp3", mimeType: "audio/mpeg", buffer: audio });
    await applySession(page.context(), author.sessionToken);
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/demo-package/accept`)).ok()).toBeTruthy();
    await applySession(page.context(), staff.sessionToken);
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/demo-package/accept`)).ok()).toBeTruthy();

    await page.goto(`/app/lab-projects/${project.id}/vetting`);
    const desk = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Vetting" }) });
    await expect(desk.getByLabel("Audience")).toBeVisible({ timeout: 45_000 });
    await desk.getByLabel("Audience").selectOption("public");
    const started = page.waitForResponse((response) => response.url().includes("/vetting/rounds") && response.ok(), { timeout: 45_000 });
    await desk.getByRole("button", { name: "Start round" }).click();
    await started;
    const book = desk.locator("section").filter({ has: page.getByRole("heading", { name: "Book" }) });
    await book.getByLabel("Min reviews").fill("1");
    await book.getByLabel("Minimum score").fill("");
    await book.getByRole("checkbox", { name: "Require a comment" }).check();
    const bookSaved = page.waitForResponse((response) => response.url().includes("/vetting/rules") && response.ok(), { timeout: 45_000 });
    await book.getByRole("button", { name: "Save rule" }).click();
    await bookSaved;
    const verse = desk.locator("section").filter({ has: page.getByRole("heading", { name: "Verse" }) });
    await verse.getByLabel("Min reviews").fill("1");
    await verse.getByLabel("Minimum score").fill("");
    await verse.getByRole("checkbox", { name: "Require a comment" }).check();
    const verseSaved = page.waitForResponse((response) => response.url().includes("/vetting/rules") && response.ok(), { timeout: 45_000 });
    await verse.getByRole("button", { name: "Save rule" }).click();
    await verseSaved;

    await applySession(page.context(), rater.sessionToken);
    await page.goto(`/vetting/${project.slug}`);
    const review = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
    await expect(review.getByText("Vetting is open.")).toBeVisible({ timeout: 45_000 });
    const bookReview = review.locator("form").filter({ has: page.getByRole("heading", { name: "Book" }) });
    await bookReview.getByLabel("Score").selectOption("5");
    await bookReview.getByLabel("Comment").fill("The book holds together.");
    await bookReview.getByRole("button", { name: "Submit review" }).click();
    await expect(bookReview.getByText("Review saved.")).toBeVisible({ timeout: 45_000 });
    const verseReview = review.locator("form").filter({ has: page.getByRole("heading", { name: "Verse" }) });
    await verseReview.getByLabel("Score").selectOption("5");
    await verseReview.getByLabel("Comment").fill("The melody is clear.");
    await verseReview.getByRole("button", { name: "Submit review" }).click();
    await expect(verseReview.getByText("Review saved.")).toBeVisible({ timeout: 45_000 });

    await applySession(page.context(), author.sessionToken);
    await page.goto(`/app/lab-projects/${project.id}/vetting`);
    const owner = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Vetting" }) });
    await owner.getByRole("button", { name: "Approve Book" }).click();
    await expect(owner.getByText("Owner approved").first()).toBeVisible({ timeout: 45_000 });
    await owner.getByRole("button", { name: "Approve Verse" }).click();
    await expect(owner.locator("section").filter({ has: page.getByRole("heading", { name: "Verse" }) }).getByText("Owner approved")).toBeVisible({ timeout: 45_000 });

    await applySession(page.context(), staff.sessionToken);
    await page.goto(`/app/lab-projects/${project.id}/vetting`);
    const manager = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Vetting" }) });
    await manager.getByRole("button", { name: "Approve Book" }).click();
    await manager.getByRole("button", { name: "Approve Verse" }).click();
    await expect(manager.getByRole("button", { name: "Enter Beta prep" })).toBeEnabled({ timeout: 45_000 });
    await manager.getByRole("button", { name: "Enter Beta prep" }).click();
    await expect(manager.getByText("Beta prep")).toBeVisible({ timeout: 45_000 });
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
