import { expect, test } from "./fixtures";

test("a member publishes a pitch and another member does not see the draft", async ({ page, createSession, applySession }) => {
  test.setTimeout(90_000);
  await applySession(await createSession("member"));

  await page.goto("/app/pitches");
  await page.getByLabel("Title").fill("Private draft");
  await page.getByRole("button", { name: "Create pitch" }).click();
  await expect(page.getByRole("heading", { name: "Edit pitch" })).toBeVisible({ timeout: 20_000 });

  await page.goto("/app/pitches");
  await page.getByLabel("Title").fill("The River Show");
  await page.getByRole("button", { name: "Create pitch" }).click();
  await expect(page.getByLabel("Material title")).toBeVisible({ timeout: 20_000 });
  await page.getByLabel("Material title").fill("Opening theme");
  await page.getByLabel("Text", { exact: true }).fill("A quiet river.");
  await page.getByRole("button", { name: "Add material" }).click();
  await expect(page.getByText("A quiet river.")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Publish" }).click();
  const publicPage = page.getByRole("link", { name: "Public page" });
  await expect(publicPage).toBeVisible({ timeout: 20_000 });
  // Soft navigation can leave a partial RSC tree; load the public page as a full document.
  const href = await publicPage.getAttribute("href");
  expect(href).toBeTruthy();
  await page.goto(href!);
  const published = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "The River Show" }) });
  await expect(published.getByText("A quiet river.")).toBeVisible({ timeout: 20_000 });

  await applySession(await createSession("member"));
  await page.goto("/app/pitches");
  await expect(page.getByRole("heading", { name: "Pitches" })).toBeVisible();
  await expect(page.getByText("Private draft")).toHaveCount(0);
  await expect(page.getByText("The River Show")).toHaveCount(0);
});
