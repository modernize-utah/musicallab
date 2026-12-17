import { randomBytes } from "node:crypto";
import { expect, test } from "./fixtures";

test("staff sponsor an eligible pitch and the author sees the lab project roles", async ({ page, createSession, applySession }) => {
  test.setTimeout(240_000);
  const staff = await createSession("staff");
  const author = await createSession("member");
  const rater = await createSession("member");
  const title = `Sponsor ${randomBytes(4).toString("hex")}`;
  await applySession(author);
  const created = await page.request.post("/api/bff/pitches", { data: { title } });
  expect(created.ok()).toBeTruthy();
  const { pitch } = (await created.json()) as { pitch: { id: string } };
  const published = await page.request.post(`/api/bff/pitches/${pitch.id}/publish`);
  expect(published.ok()).toBeTruthy();
  const { pitch: live } = (await published.json()) as { pitch: { slug: string } };

  await applySession(rater);
  const rated = await page.request.put(`/api/bff/pitches/${pitch.id}/rating`, { data: { score: 5 } });
  expect(rated.ok()).toBeTruthy();

  await applySession(staff);
  await page.goto(`/app/staff/pitches/${pitch.id}`);
  const decision = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
  await decision.getByLabel("Staff score").fill("4");
  await decision.getByRole("combobox", { name: "Decision" }).selectOption("greenlit");
  await decision.getByRole("checkbox", { name: "Terms of service" }).check();
  await decision.getByLabel("Comment").fill("Ready for sponsorship");
  await decision.getByRole("button", { name: "Save decision" }).click();
  await expect(decision.getByText("Eligible", { exact: true })).toBeVisible({ timeout: 30_000 });

  await decision.getByLabel("Project manager").selectOption({ label: `${staff.userId}@example.com` }, { timeout: 30_000 });
  await decision.getByRole("button", { name: "Sponsor" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Sponsor", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/lab-projects\/lab_/, { timeout: 30_000 });
  const projectUrl = page.url();
  const home = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
  await expect(home.getByRole("heading", { level: 1, name: title })).toBeVisible({ timeout: 30_000 });
  await expect(home.getByText("Planning")).toBeVisible();
  await expect(home.getByText("In Development")).toBeVisible();
  await expect(home.getByText(`${staff.userId}@example.com Project manager`)).toBeVisible();

  await applySession(author);
  await page.goto(projectUrl);
  const authorHome = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
  await expect(authorHome.getByText(`${author.userId}@example.com Owner`)).toBeVisible({ timeout: 30_000 });
  await expect(authorHome.getByText(`${staff.userId}@example.com Project manager`)).toBeVisible();
  await expect(authorHome.getByText("Planning")).toBeVisible();
  await expect(authorHome.getByText("In Development")).toBeVisible();

  await page.context().clearCookies();
  await page.goto(`/pitches/${live.slug}`);
  const publicPage = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
  await expect(publicPage.getByText("Sponsored by Musical Lab")).toBeVisible({ timeout: 30_000 });
  await expect(publicPage.locator('a[href*="/app/lab-projects"]')).toHaveCount(0);

  await applySession(author);
  const removed = await page.goto("/app/projects");
  expect(removed?.status()).toBe(404);
});
