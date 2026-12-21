import { expect, json, test } from "./fixtures";
import type { Page } from "@playwright/test";

async function applicationNav(page: Page) {
  const open = page.getByRole("button", { name: "Open navigation" });
  if (await open.isVisible()) {
    await open.click();
    await expect(page.getByRole("dialog", { name: "Musical Lab" })).toBeVisible();
  }
  return page.getByRole("navigation", { name: "Application" }).filter({ visible: true });
}

test("a member sees next actions without Staff, and a staff member sees Staff", async ({ page, request, createSession, applySession }) => {
  const member = await createSession("member");
  await applySession(member);

  await page.goto("/app");
  await expect(page.getByRole("heading", { level: 1, name: "Musical Lab" })).toBeVisible();
  await expect(page.getByRole("main").getByText("You are a member of Musical Lab.")).toBeVisible();
  const actions = page.getByRole("navigation", { name: "Next actions" });
  await expect(actions.getByRole("link", { name: "Create a pitch" })).toBeVisible();
  await expect(actions.getByRole("link", { name: "Open lab projects" })).toBeVisible();
  await expect(actions.getByRole("link", { name: "Open productions" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Staff" })).toHaveCount(0);

  const nav = await applicationNav(page);
  await expect(nav.getByText("Create")).toBeVisible();
  await expect(nav.getByText("Produce")).toBeVisible();
  await expect(nav.getByRole("link", { name: "Pitch queue" })).toHaveCount(0);

  const promoted = await json<{ sessionToken: string }>(
    await request.post("/api/e2e/session", { data: { userId: member.userId, role: "staff" } }),
  );
  await applySession({ userId: member.userId, sessionToken: promoted.sessionToken });
  await page.reload();
  await expect(page.getByRole("region", { name: "Staff" })).toBeVisible();
  await expect((await applicationNav(page)).getByRole("link", { name: "Pitch queue" })).toBeVisible();
});

test("the header shows the active company and can switch", async ({ page, createSession, applySession }) => {
  const member = await createSession("member");
  await applySession(member);
  await page.goto("/app");

  await expect(page.getByRole("button", { name: "Company: Musical Lab" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Company: Musical Lab" }).click();
  await expect(page.getByRole("menu")).toBeVisible();
});

test("switching companies hides the previous company's productions and settings", async ({
  page,
  createSession,
  applySession,
  seed,
}) => {
  test.setTimeout(660_000);
  const { title, project, restrictions } = await seed.listedShow();
  const buyer = await createSession("member");
  await applySession(buyer);
  await page.goto(`/catalog/${project.slug}`);
  await expect(page.getByRole("main").getByText(restrictions, { exact: true })).toBeVisible({ timeout: 45_000 });
  await page.getByRole("main").getByLabel("Company name").fill("Harbor High");
  await page.getByRole("main").getByRole("button", { name: "Accept terms" }).click();
  await expect(page).toHaveURL(/\/app\/productions\//, { timeout: 45_000 });

  await page.goto("/app/productions");
  await expect(page.getByRole("main").getByRole("link", { name: `Open ${title}` })).toBeVisible({ timeout: 45_000 });
  await page.goto("/app/settings");
  await expect(page.getByRole("main").getByLabel("Name")).toHaveValue("Harbor High", { timeout: 45_000 });

  await page.getByRole("button", { name: "Company: Harbor High" }).click();
  await page.getByRole("menuitem", { name: "Use Musical Lab" }).click();
  await expect(page.getByRole("button", { name: "Company: Musical Lab" })).toBeVisible({ timeout: 30_000 });

  await page.goto("/app/productions");
  await expect(page.getByRole("heading", { level: 1, name: "Productions" })).toBeVisible({ timeout: 45_000 });
  await expect(page.getByRole("main").getByRole("link", { name: `Open ${title}` })).toHaveCount(0);
  await page.goto("/app/settings");
  await expect(page.getByRole("main").getByLabel("Name")).not.toHaveValue("Harbor High", { timeout: 45_000 });
});

test("a failed company switch keeps the current company", async ({ page, createSession, applySession, seed }) => {
  test.setTimeout(660_000);
  const { project, restrictions } = await seed.listedShow();
  const buyer = await createSession("member");
  await applySession(buyer);
  await page.goto(`/catalog/${project.slug}`);
  await expect(page.getByRole("main").getByText(restrictions, { exact: true })).toBeVisible({ timeout: 45_000 });
  await page.getByRole("main").getByLabel("Company name").fill("Harbor High");
  await page.getByRole("main").getByRole("button", { name: "Accept terms" }).click();
  await expect(page).toHaveURL(/\/app\/productions\//, { timeout: 45_000 });

  await page.route("**/api/bff/tenants/active", (route) =>
    route.fulfill({ status: 500, body: JSON.stringify({ error: "Could not switch company" }) }),
  );
  await page.getByRole("button", { name: "Company: Harbor High" }).click();
  await page.getByRole("menuitem", { name: "Use Musical Lab" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Could not switch company" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Company: Harbor High" })).toBeVisible();
});
