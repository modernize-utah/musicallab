import { expect, test, main } from "./fixtures";

test("brand settings stay read-only after a failed load and a save survives reload in both themes", async ({
  page,
  createSession,
  applySession,
  seed,
}) => {
  test.setTimeout(660_000);
  const { restrictions, project } = await seed.listedShow();
  const buyer = await createSession("member");
  await applySession(buyer);
  await page.goto(`/catalog/${project.slug}`);
  const show = main(page);
  await expect(show.getByText(restrictions, { exact: true })).toBeVisible({ timeout: 45_000 });
  await show.getByLabel("Company name").fill("Harbor High");
  await show.getByRole("button", { name: "Accept terms" }).click();
  await expect(page).toHaveURL(/\/app\/productions\//, { timeout: 45_000 });

  await page.route("**/api/bff/brand", (route) => {
    if (route.request().method() === "GET") {
      return route.fulfill({ status: 500, body: JSON.stringify({ error: "Branding could not be loaded" }) });
    }
    return route.continue();
  });
  await page.goto("/app/settings");
  await expect(main(page).getByRole("button", { name: "Try again" })).toBeVisible({ timeout: 45_000 });
  await expect(main(page).getByRole("button", { name: "Save branding" })).toHaveCount(0);
  await page.unroute("**/api/bff/brand");

  await page.goto("/app/settings");
  const settings = main(page);
  await expect(settings.getByLabel("Name")).toBeVisible({ timeout: 45_000 });
  await settings.getByLabel("Name").fill("Harbor High");
  await settings.getByLabel("Slug").fill(`harbor-${buyer.userId.slice(-8)}`);
  await settings.getByLabel("Primary").fill("not-a-color");
  await expect(settings.getByText("Enter hex colors such as #18181b.")).toBeVisible();
  await expect(settings.getByRole("button", { name: "Save branding" })).toBeDisabled();
  await settings.getByLabel("Primary").fill("#1d4ed8");
  await settings.getByLabel("Foreground").fill("#f8fafc");
  await expect(settings.getByText("Contrast passes AA.")).toBeVisible();
  const saved = page.waitForResponse((response) => response.url().includes("/api/bff/brand") && response.request().method() === "PUT");
  await settings.getByRole("button", { name: "Save branding" }).click();
  const put = await saved;
  expect(put.ok(), await put.text()).toBeTruthy();
  await expect(settings.getByText("Branding saved.")).toBeVisible({ timeout: 45_000 });
  await expect(settings.getByLabel("Primary")).toHaveValue("#1d4ed8", { timeout: 45_000 });

  await page.reload();
  await expect(main(page).getByLabel("Primary")).toHaveValue("#1d4ed8", { timeout: 45_000 });
  const theme = page.getByRole("button", { name: /Switch to (light|dark) mode/ });
  await theme.click();
  await page.reload();
  await expect(main(page).getByLabel("Primary")).toHaveValue("#1d4ed8", { timeout: 45_000 });
  await page.getByRole("button", { name: /Switch to (light|dark) mode/ }).click();
  await page.reload();
  await expect(main(page).getByLabel("Foreground")).toHaveValue("#f8fafc", { timeout: 45_000 });
});
