import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";

test("public home is reachable and accessible", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Musical Lab" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Modernize Utah" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Creator" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Producer" })).toBeVisible();
  await page.getByRole("link", { name: "Skip to content" }).focus();
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();

  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("sign-in shows the sign-in form, or explains how to connect auth", async ({ page }) => {
  await page.goto("/sign-in");
  // Which heading renders depends on whether Modernize Utah auth is configured for the server.
  await expect(page.getByRole("heading", { level: 1, name: /^(Sign in|Sign-in is not configured)$/ })).toBeVisible();
});
