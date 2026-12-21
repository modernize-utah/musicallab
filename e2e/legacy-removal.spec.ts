import { expect, main, test } from "./fixtures";

test("the home is Musical Lab and a member can open pitches", async ({ page, createSession, applySession }) => {
  test.setTimeout(120_000);
  await page.goto("/");
  await expect(main(page).getByRole("heading", { level: 1, name: "Musical Lab" })).toBeVisible();
  await expect(main(page).getByText(/create a community/i)).toHaveCount(0);

  await applySession(await createSession("member"));
  await page.goto("/app");
  const app = main(page);
  await expect(app.getByRole("heading", { level: 1, name: "Musical Lab" })).toBeVisible();
  await expect(app.getByText(/create a community/i)).toHaveCount(0);
  await app.getByRole("navigation", { name: "Next actions" }).getByRole("link", { name: "Create a pitch" }).click();
  await expect(main(page).getByRole("heading", { level: 1, name: "Pitches" })).toBeVisible();
  const removed = await page.goto("/projects");
  expect(removed?.status()).toBe(404);
});
