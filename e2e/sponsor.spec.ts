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

test("staff sponsor an eligible pitch and the author sees the lab project roles", async ({ page, request }) => {
  test.setTimeout(240_000);
  const staff = await createSession(request, "staff");
  const author = await createSession(request, "member");
  const rater = await createSession(request, "member");
  let previous: { minRatings: number; minAverage: number } | null = null;
  const title = `Sponsor ${randomBytes(4).toString("hex")}`;
  try {
    await applySession(page.context(), staff.sessionToken);
    const current = await page.request.get("/api/bff/platform/rating-thresholds");
    expect(current.ok()).toBeTruthy();
    previous = (await current.json()) as { minRatings: number; minAverage: number };
    const lowered = await page.request.put("/api/bff/platform/rating-thresholds", {
      data: { minRatings: 1, minAverage: 4 },
    });
    expect(lowered.ok()).toBeTruthy();

    await applySession(page.context(), author.sessionToken);
    const created = await page.request.post("/api/bff/pitches", { data: { title } });
    expect(created.ok()).toBeTruthy();
    const { pitch } = (await created.json()) as { pitch: { id: string } };
    const published = await page.request.post(`/api/bff/pitches/${pitch.id}/publish`);
    expect(published.ok()).toBeTruthy();
    const { pitch: live } = (await published.json()) as { pitch: { slug: string } };

    await applySession(page.context(), rater.sessionToken);
    const rated = await page.request.put(`/api/bff/pitches/${pitch.id}/rating`, { data: { score: 5 } });
    expect(rated.ok()).toBeTruthy();

    await applySession(page.context(), staff.sessionToken);
    await page.goto(`/app/staff/pitches/${pitch.id}`);
    const decision = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
    await decision.getByLabel("Staff score").fill("4");
    await decision.getByLabel("Decision").selectOption("greenlit");
    await decision.getByRole("checkbox", { name: "Terms of service" }).check();
    await decision.getByLabel("Comment").fill("Ready for sponsorship");
    await decision.getByRole("button", { name: "Save decision" }).click();
    await expect(decision.getByText("Eligible", { exact: true })).toBeVisible({ timeout: 30_000 });

    await decision.getByLabel("Project manager").selectOption({ label: `${staff.userId}@example.com` }, { timeout: 30_000 });
    await decision.getByRole("button", { name: "Sponsor" }).click();
    await expect(page).toHaveURL(/\/app\/lab-projects\/lab_/, { timeout: 30_000 });
    const projectUrl = page.url();
    const home = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
    await expect(home.getByRole("heading", { level: 1, name: title })).toBeVisible({ timeout: 30_000 });
    await expect(home.getByText("Planning")).toBeVisible();
    await expect(home.getByText("In Development")).toBeVisible();
    await expect(home.getByText(`${staff.userId}@example.com Project manager`)).toBeVisible();

    await applySession(page.context(), author.sessionToken);
    await page.goto(projectUrl);
    const authorHome = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
    await expect(authorHome.getByText(`${author.userId}@example.com Owner`)).toBeVisible({ timeout: 30_000 });
    await expect(authorHome.getByText(`${staff.userId}@example.com Project manager`)).toBeVisible();
    await expect(authorHome.getByText("Planning")).toBeVisible();
    await expect(authorHome.getByText("In Development")).toBeVisible();

    await page.context().clearCookies();
    await page.goto(`/pitches/${live.slug}`);
    const publicPage = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
    await expect(publicPage.getByText("Sponsored by Musical Lab")).toBeVisible({ timeout: 30_000 });
    await expect(publicPage.locator('a[href*="/app/lab-projects"]')).toHaveCount(0);

    await applySession(page.context(), author.sessionToken);
    await page.goto("/app/projects");
    const legacy = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Projects", exact: true }) });
    await expect(legacy.getByRole("heading", { name: "Projects", exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(legacy.getByText(title)).toHaveCount(0);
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
