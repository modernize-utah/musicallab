import { expect, json, main, test } from "./fixtures";

async function assertPageChrome(page: import("@playwright/test").Page) {
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  const skip = page.getByRole("link", { name: "Skip to content" });
  await skip.focus();
  await expect(skip).toBeFocused();
  await expect(skip).toHaveAttribute("href", "#main");
  await expect(page.locator("#main")).toHaveCount(1);
}

async function assertNoHorizontalOverflow(page: import("@playwright/test").Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

test("audited pages keep one h1, a skip link, and no 320px overflow", async ({ page, createSession, applySession, seed }) => {
  test.setTimeout(660_000);
  await applySession(await createSession("member"));

  await page.goto("/app");
  await expect(page.getByRole("heading", { level: 1, name: "Musical Lab" })).toBeVisible();
  await assertPageChrome(page);

  const { pitch } = await json<{ pitch: { id: string } }>(await page.request.post("/api/bff/pitches", { data: { title: "A11y pitch" } }));
  await page.goto(`/app/pitches/${pitch.id}`);
  await expect(page.getByRole("heading", { level: 1, name: "Edit pitch" })).toBeVisible({ timeout: 20_000 });
  await assertPageChrome(page);

  const { project } = await seed.listedShow();
  await page.goto(`/catalog/${project.slug}`);
  await main(page).getByLabel("Company name").fill("Harbor High");
  await main(page).getByRole("button", { name: "Accept terms" }).click();
  await expect(page).toHaveURL(/\/app\/productions\//, { timeout: 45_000 });
  const licenseId = new URL(page.url()).pathname.split("/")[3];

  await page.goto(`/app/productions/${licenseId}/people`);
  await expect(page.getByRole("heading", { level: 1, name: "People" })).toBeVisible({ timeout: 45_000 });
  await assertPageChrome(page);

  await page.goto(`/app/productions/${licenseId}/tickets`);
  await expect(page.getByRole("heading", { level: 1, name: "Tickets" })).toBeVisible({ timeout: 45_000 });
  await assertPageChrome(page);

  await page.goto(`/app/productions/${licenseId}`);
  await main(page).getByRole("link", { name: "Opening", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Opening" })).toBeVisible({ timeout: 45_000 });
  await assertPageChrome(page);

  await page.setViewportSize({ width: 320, height: 568 });
  for (const path of ["/app", `/app/pitches/${pitch.id}`, `/app/productions/${licenseId}/people`, `/app/productions/${licenseId}/tickets`, page.url()]) {
    await page.goto(path.startsWith("http") ? path : path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 45_000 });
    await assertNoHorizontalOverflow(page);
  }

  await page.goto("/app");
  await expect(page.getByRole("heading", { level: 1, name: "Musical Lab" })).toBeVisible();
  await page.evaluate(() => {
    document.documentElement.style.zoom = "2";
  });
  await assertNoHorizontalOverflow(page);
});

test("public home and signed-in home stay within 320px at 200% zoom", async ({ page, createSession, applySession }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Musical Lab" })).toBeVisible();
  await page.evaluate(() => {
    document.documentElement.style.zoom = "2";
  });
  await assertNoHorizontalOverflow(page);

  await applySession(await createSession("member"));
  await page.goto("/app");
  await expect(page.getByRole("heading", { level: 1, name: "Musical Lab" })).toBeVisible();
  await page.evaluate(() => {
    document.documentElement.style.zoom = "2";
  });
  await assertNoHorizontalOverflow(page);
});

test("keyboard users can cancel a confirm dialog and keep ticket tab focus", async ({ page, createSession, applySession, seed }) => {
  test.setTimeout(660_000);
  await applySession(await createSession("member"));
  const { pitch } = await json<{ pitch: { id: string } }>(await page.request.post("/api/bff/pitches", { data: { title: "Confirm focus" } }));
  await page.goto(`/app/pitches/${pitch.id}`);
  await expect(page.getByRole("heading", { name: "Edit pitch" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Add material" }).click();
  await page.getByLabel("Material title").fill("Harbor theme");
  await page.getByLabel("Text", { exact: true }).fill("Quiet water.");
  await page.getByRole("button", { name: "Add material" }).click();
  await expect(page.getByText("Quiet water.")).toBeVisible({ timeout: 20_000 });

  const remove = page.getByRole("button", { name: "Remove Harbor theme", exact: true });
  await remove.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alertdialog", { name: "Remove Harbor theme?" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(remove).toBeFocused();
  await expect(page.getByText("Quiet water.")).toBeVisible();

  const { project } = await seed.listedShow();
  await page.goto(`/catalog/${project.slug}`);
  await main(page).getByLabel("Company name").fill("Harbor High");
  await main(page).getByRole("button", { name: "Accept terms" }).click();
  await expect(page).toHaveURL(/\/app\/productions\//, { timeout: 45_000 });
  const licenseId = new URL(page.url()).pathname.split("/")[3];
  await page.goto(`/app/productions/${licenseId}/tickets`);
  const offers = page.getByRole("tab", { name: "Offers" });
  await offers.focus();
  await expect(offers).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Seating" })).toBeFocused();
  await page.getByRole("tab", { name: "Offers" }).click();
  await page.getByRole("button", { name: "Add an offer" }).click();
  await page.getByRole("button", { name: "Add offer" }).click();
  await expect(page.getByText("Offer saved. Payment goes through Zeffy in the next step.")).toBeVisible({ timeout: 45_000 });
  await expect(page.getByRole("tab", { name: "Offers" })).toBeVisible();
});

test("the mobile navigation sheet returns focus to its trigger", async ({ page, createSession, applySession }) => {
  await applySession(await createSession("member"));
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/app");
  const open = page.getByRole("button", { name: "Open navigation" });
  await open.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Musical Lab" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Musical Lab" })).toHaveCount(0);
  await expect(open).toBeFocused();
});

test("theme choice can set Dark, survive reload, and return to System", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const theme = page.getByRole("button", { name: /Theme:/ }).first();
  await theme.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByRole("button", { name: "Theme: Dark" }).first()).toBeVisible();

  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByRole("button", { name: "Theme: Dark" }).first()).toBeVisible();

  await page.getByRole("button", { name: "Theme: Dark" }).first().click();
  await page.getByRole("menuitemradio", { name: "System" }).click();
  await expect(page.getByRole("button", { name: "Theme: System" }).first()).toBeVisible();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
});
