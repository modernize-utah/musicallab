import { randomBytes } from "node:crypto";
import { expect, test, type APIRequestContext, type BrowserContext } from "@playwright/test";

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

test("a snapshot keeps the character name from that moment", async ({ page, request }) => {
  test.setTimeout(240_000);
  const staff = await createSession(request, "staff");
  const author = await createSession(request, "member");
  const rater = await createSession(request, "member");
  let previous: { minRatings: number; minAverage: number } | null = null;
  const title = `Versions ${randomBytes(4).toString("hex")}`;
  try {
    await applySession(page.context(), staff.sessionToken);
    const current = await page.request.get("/api/bff/platform/rating-thresholds");
    expect(current.ok()).toBeTruthy();
    previous = (await current.json()) as { minRatings: number; minAverage: number };
    expect((await page.request.put("/api/bff/platform/rating-thresholds", { data: { minRatings: 1, minAverage: 4 } })).ok()).toBeTruthy();

    await applySession(page.context(), author.sessionToken);
    const created = await page.request.post("/api/bff/pitches", { data: { title } });
    expect(created.ok()).toBeTruthy();
    const { pitch } = (await created.json()) as { pitch: { id: string } };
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
    const sponsored = await page.request.post(`/api/bff/staff/pitches/${pitch.id}/sponsor`, {
      data: { projectManagerUserId: staff.userId },
    });
    expect(sponsored.ok()).toBeTruthy();
    const { project } = (await sponsored.json()) as { project: { id: string } };

    await applySession(page.context(), author.sessionToken);
    const character = await page.request.post(`/api/bff/lab-projects/${project.id}/characters`, { data: { name: "Ada" } });
    expect(character.ok()).toBeTruthy();
    const { character: ada } = (await character.json()) as { character: { id: string } };
    const act = await page.request.post(`/api/bff/lab-projects/${project.id}/acts`, { data: { title: "Act I" } });
    expect(act.ok()).toBeTruthy();
    const { act: createdAct } = (await act.json()) as { act: { id: string } };
    const scene = await page.request.post(`/api/bff/lab-projects/${project.id}/acts/${createdAct.id}/scenes`, { data: { title: "Opening" } });
    expect(scene.ok()).toBeTruthy();
    const { scene: opening } = (await scene.json()) as { scene: { id: string } };
    const line = await page.request.post(`/api/bff/lab-projects/${project.id}/scenes/${opening.id}/contents`, {
      data: { kind: "dialog", body: `[[character:${ada.id}]] hello` },
    });
    expect(line.ok()).toBeTruthy();

    await page.goto(`/app/lab-projects/${project.id}`);
    const home = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
    await expect(home.getByRole("button", { name: "Snapshot" })).toBeVisible({ timeout: 30_000 });
    await home.getByRole("button", { name: "Snapshot" }).click();
    const versionLink = home.getByRole("link", { name: "Version 1" });
    await expect(versionLink).toBeVisible({ timeout: 30_000 });
    const versionHref = await versionLink.getAttribute("href");

    await home.getByRole("button", { name: "Edit Ada" }).click();
    await home.getByLabel("Character name").fill("Bea");
    await home.getByRole("button", { name: "Save character" }).click();
    await expect(home.getByRole("button", { name: "Edit Bea" })).toBeVisible({ timeout: 30_000 });

    await page.goto(`/app/lab-projects/${project.id}/script`);
    const script = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Working script" }) });
    await expect(script.getByText("Bea hello")).toBeVisible({ timeout: 30_000 });

    await page.goto(versionHref ?? "");
    const frozen = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Version 1" }) });
    await expect(frozen.getByText("Ada hello")).toBeVisible({ timeout: 30_000 });
    await expect(frozen.getByText("Bea hello")).toHaveCount(0);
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
