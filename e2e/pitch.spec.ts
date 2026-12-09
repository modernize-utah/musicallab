import { randomBytes } from "node:crypto";
import { expect, test, type APIRequestContext, type BrowserContext } from "@playwright/test";

async function signIn(request: APIRequestContext, context: BrowserContext, role: "member" | "staff" = "member") {
  const userId = `user_${randomBytes(8).toString("hex")}`;
  const secure = process.env.NODE_ENV === "production";
  const created = await request.post("/api/e2e/session", { data: { userId, role } });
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

test("a member publishes a pitch and another member does not see the draft", async ({ page, request }) => {
  test.setTimeout(90_000);
  const authorId = await signIn(request, page.context());
  let readerId = "";
  try {
    await page.goto("/app/pitches");
    await page.getByLabel("Title").fill("Private draft");
    await page.getByRole("button", { name: "Create pitch" }).click();
    await expect(page.getByRole("heading", { name: "Edit pitch" })).toBeVisible({ timeout: 20_000 });

    await page.goto("/app/pitches");
    await page.getByLabel("Title").fill("The River Show");
    await page.getByRole("button", { name: "Create pitch" }).click();
    await expect(page.getByLabel("Material title")).toBeVisible({ timeout: 20_000 });
    await page.getByLabel("Material title").fill("Opening theme");
    await page.getByLabel("Text").fill("A quiet river.");
    await page.getByRole("button", { name: "Add material" }).click();
    await expect(page.getByText("A quiet river.")).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: "Publish" }).click();
    await expect(page.getByRole("link", { name: "Public page" })).toBeVisible({ timeout: 20_000 });
    await page.getByRole("link", { name: "Public page" }).click();
    const published = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "The River Show" }) });
    await expect(published.getByText("A quiet river.")).toBeVisible({ timeout: 20_000 });

    readerId = await signIn(request, page.context());
    await page.goto("/app/pitches");
    await expect(page.getByRole("heading", { name: "Pitches" })).toBeVisible();
    await expect(page.getByText("Private draft")).toHaveCount(0);
    await expect(page.getByText("The River Show")).toHaveCount(0);
  } finally {
    await request.delete("/api/e2e/session", { data: { userId: authorId } });
    if (readerId) {
      await request.delete("/api/e2e/session", { data: { userId: readerId } });
    }
  }
});
