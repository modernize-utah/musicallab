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

test("the owner writes a dialog line that shows the character name, and delete is refused", async ({ page, request }) => {
  test.setTimeout(240_000);
  const staff = await createSession(request, "staff");
  const author = await createSession(request, "member");
  const rater = await createSession(request, "member");
  let previous: { minRatings: number; minAverage: number } | null = null;
  const title = `Script ${randomBytes(4).toString("hex")}`;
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
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/characters`, { data: { name: "Ada" } })).ok()).toBeTruthy();

    await page.goto(`/app/lab-projects/${project.id}/script`);
    const script = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Working script" }) });
    await expect(script.getByText("No acts yet.")).toBeVisible({ timeout: 30_000 });
    await script.getByLabel("Act title").fill("Act I");
    await script.getByRole("button", { name: "Add act" }).click();
    await expect(script.getByRole("heading", { name: "Act I" })).toBeVisible({ timeout: 30_000 });

    await script.getByLabel("Scene title").fill("Opening");
    await script.getByRole("button", { name: "Add scene" }).click();
    await expect(script.getByRole("heading", { name: "Opening" })).toBeVisible({ timeout: 30_000 });

    await script.getByLabel("Speaker").selectOption({ label: "Ada" });
    await script.getByLabel("Line").fill("hello");
    await script.getByRole("button", { name: "Add dialog" }).click();
    await expect(script.getByText("Ada hello")).toBeVisible({ timeout: 30_000 });
    await expect(script.getByText("[[character:")).toHaveCount(0);

    await page.goto(`/app/lab-projects/${project.id}`);
    const home = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
    await expect(home.getByRole("button", { name: "Delete Ada" })).toBeVisible({ timeout: 30_000 });
    await home.getByRole("button", { name: "Delete Ada" }).click();
    await expect(home.getByRole("alert")).toContainText("Opening", { timeout: 30_000 });
    await expect(home.getByRole("button", { name: "Delete Ada" })).toBeVisible();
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
