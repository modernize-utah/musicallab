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

test("staff greenlight shows eligible and a rejection shows blocked", async ({ page, request }) => {
  test.setTimeout(180_000);
  const staff = await createSession(request, "staff");
  const author = await createSession(request, "member");
  const rater = await createSession(request, "member");
  let previous: { minRatings: number; minAverage: number } | null = null;
  const title = `Greenlight ${randomBytes(4).toString("hex")}`;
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
    await page.goto("/app/staff/pitches");
    const row = page.getByRole("listitem").filter({ hasText: title });
    await expect(row.getByText("Blocked", { exact: true })).toBeVisible({ timeout: 30_000 });
    await row.getByRole("link", { name: title }).click();

    const decision = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
    await decision.getByLabel("Staff score").fill("4");
    await decision.getByLabel("Decision").selectOption("greenlit");
    await decision.getByRole("checkbox", { name: "Terms of service" }).check();
    await decision.getByLabel("Comment").fill("Ready for sponsorship");
    await decision.getByRole("button", { name: "Save decision" }).click();
    await expect(decision.getByText("Eligible", { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(decision.getByText("Decision: Greenlit")).toBeVisible();

    await page.context().clearCookies();
    await page.goto(`/pitches/${live.slug}`);
    const publicPage = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
    await expect(publicPage.getByText("1 unique rating")).toBeVisible({ timeout: 20_000 });
    await expect(publicPage.getByText("Decision: Greenlit")).toHaveCount(0);
    await expect(publicPage.getByLabel("Staff score")).toHaveCount(0);

    await applySession(page.context(), author.sessionToken);
    await page.goto(`/app/pitches/${pitch.id}`);
    const authorView = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Edit pitch" }) });
    await expect(authorView.getByText("Eligible", { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(authorView.getByText("Decision: Greenlit")).toBeVisible();
    await expect(authorView.getByText("Met: staff greenlight")).toBeVisible();
    await expect(authorView.getByText("Met: terms of service")).toBeVisible();
    await expect(authorView.getByLabel("Staff score")).toHaveCount(0);

    await applySession(page.context(), staff.sessionToken);
    await page.goto(`/app/staff/pitches/${pitch.id}`);
    const rejected = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
    await rejected.getByLabel("Decision").selectOption("rejected");
    await rejected.getByRole("button", { name: "Save decision" }).click();
    await expect(rejected.getByText("Blocked", { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(rejected.getByText("Decision: Rejected")).toBeVisible();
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
