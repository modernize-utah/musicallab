import AxeBuilder from "@axe-core/playwright";
import { expect, main, test } from "./fixtures";

test("public home is reachable and accessible", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Musical Lab" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Modernize Utah" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse catalog" })).toBeVisible();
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
  await expect(page.getByRole("link", { name: "Back to home" })).toBeVisible();
  await expect(page).toHaveTitle(/Sign in|Sign-in is not configured/);
});

test("a failed sign-in can be retried at a phone width", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://mu-auth.org/**", (route) => route.abort());
  await page.goto("/sign-in");
  const heading = page.getByRole("heading", { level: 1, name: /^(Sign in|Sign-in is not configured)$/ });
  await expect(heading).toBeVisible();
  if ((await heading.textContent()) === "Sign-in is not configured") {
    await expect(page.getByRole("link", { name: "Back to home" })).toBeVisible();
    return;
  }

  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: /Sign-in could not be started|Sign-in timed out|could not/i })).toBeVisible({
    timeout: 25_000,
  });
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await page.unroute("https://mu-auth.org/**");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTitle("Sign in with Modernize Utah")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test("callback, sent, and sign-up explain the next step", async ({ page }) => {
  await page.goto("/sign-in/callback");
  await expect(page.getByRole("heading", { level: 1, name: "Signing in" })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Signing in");
  await expect(page.getByRole("link", { name: "Back to sign in" })).toBeVisible({ timeout: 12_000 });
  await expect(page).toHaveTitle(/Signing in/);

  await page.goto("/sign-in/sent");
  await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to sign in" })).toBeVisible();
  await expect(page).toHaveTitle(/Check your email/);

  await page.goto("/sign-up");
  await expect(page.getByRole("heading", { level: 1, name: "Create an account" })).toBeVisible();
  await expect(page.getByText(/Modernize Utah/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
  await expect(page).toHaveTitle(/Create an account/);
});

test("an unknown route and a missing app page offer a way back", async ({ page, createSession, applySession }) => {
  await page.goto("/this-route-does-not-exist");
  await expect(page.getByRole("heading", { level: 1, name: "Not found" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to home" })).toBeFocused();
  await expect(page).toHaveTitle(/Not found/);

  await applySession(await createSession("member"));
  await page.goto("/app/this-route-does-not-exist");
  await expect(page.getByRole("heading", { level: 1, name: "Not found" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Go to overview" })).toBeFocused();
  await expect(page).toHaveTitle(/Not found/);
});

test("a thrown app error focuses retry", async ({ page, createSession, applySession }) => {
  await applySession(await createSession("member"));
  await page.goto("/app/e2e-throw");
  await expect(page.getByRole("heading", { level: 1, name: "Something went wrong" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeFocused();
  await expect(page.getByRole("link", { name: "Go to overview" })).toBeVisible();
  await expect(main(page).getByText(/digest|e2e throw/i)).toHaveCount(0);
});
