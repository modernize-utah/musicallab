import { randomBytes } from "node:crypto";
import { expect, test, type APIRequestContext, type BrowserContext } from "@playwright/test";

async function signIn(request: APIRequestContext, context: BrowserContext) {
  const userId = `user_${randomBytes(8).toString("hex")}`;
  const secure = process.env.NODE_ENV === "production";
  const created = await request.post("/api/e2e/session", { data: { userId, role: "member" } });
  expect(created.ok()).toBeTruthy();
  const { sessionToken } = (await created.json()) as { sessionToken: string };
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
  return userId;
}

test("a member rates a published pitch once, then replaces that score", async ({ page, request }) => {
  test.setTimeout(90_000);
  const authorId = await signIn(request, page.context());
  let raterId = "";
  const title = `Rated ${randomBytes(4).toString("hex")}`;
  try {
    const created = await page.request.post("/api/bff/pitches", { data: { title } });
    expect(created.ok()).toBeTruthy();
    const { pitch } = (await created.json()) as { pitch: { id: string } };
    const published = await page.request.post(`/api/bff/pitches/${pitch.id}/publish`);
    expect(published.ok()).toBeTruthy();
    const { pitch: live } = (await published.json()) as { pitch: { slug: string } };

    await page.goto(`/pitches/${live.slug}`);
    const authorView = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
    await expect(authorView.getByText("Not met: 100 unique ratings")).toBeVisible({ timeout: 20_000 });
    await expect(authorView.getByText("Not met: average over 4")).toBeVisible();
    await expect(authorView.getByRole("group", { name: "Rate this pitch" })).toHaveCount(0);

    raterId = await signIn(request, page.context());
    await page.goto(`/pitches/${live.slug}`);
    const raterView = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
    await raterView.getByRole("group", { name: "Rate this pitch" }).getByRole("button", { name: "5" }).click();
    await expect(raterView.getByText("Average 5.0")).toBeVisible({ timeout: 20_000 });
    await expect(raterView.getByText("1 unique rating")).toBeVisible();

    await raterView.getByRole("group", { name: "Rate this pitch" }).getByRole("button", { name: "3" }).click();
    await expect(raterView.getByText("Average 3.0")).toBeVisible({ timeout: 20_000 });
    await expect(raterView.getByText("1 unique rating")).toBeVisible();

    await page.context().clearCookies();
    await page.goto(`/pitches/${live.slug}`);
    const visitorView = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
    await expect(visitorView.getByRole("link", { name: "Sign in to rate" })).toBeVisible({ timeout: 20_000 });
    await expect(visitorView.getByText("1 unique rating")).toBeVisible({ timeout: 20_000 });
    await expect(visitorView.getByText("Average 3.0")).toBeVisible();
  } finally {
    await request.delete("/api/e2e/session", { data: { userId: authorId } });
    if (raterId) {
      await request.delete("/api/e2e/session", { data: { userId: raterId } });
    }
  }
});
