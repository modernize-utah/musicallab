import { expect, main, openSectionLink, test } from "./fixtures";

test("lab project and production section groups stay usable on a narrow viewport", async ({ page, applySession, seed }) => {
  test.setTimeout(300_000);
  const { author, project } = await seed.sponsoredShow();
  await applySession(author);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/app/lab-projects/${project.id}`);
  const projectNav = page.getByRole("navigation", { name: "Project sections" });
  await expect(projectNav.getByRole("link", { name: "Overview" })).toBeVisible({ timeout: 45_000 });
  await expect(projectNav.getByRole("button", { name: "Writing" })).toBeVisible();
  await expect(projectNav.getByRole("link", { name: "Songs" })).toHaveCount(0);

  await openSectionLink(page, "Project sections", "Script");
  await expect(main(page).getByRole("heading", { level: 1, name: "Working script" })).toBeVisible({ timeout: 45_000 });
  await expect(projectNav.getByRole("link", { name: "Script" })).toHaveAttribute("aria-current", "page");

  const projectOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  expect(projectOverflow).toBe(false);
});
