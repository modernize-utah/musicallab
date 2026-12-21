import { randomBytes } from "node:crypto";
import { expect, test } from "./fixtures";

test("staff sponsor an eligible pitch and the author sees the lab project roles", async ({ page, createSession, applySession }) => {
  test.setTimeout(240_000);
  const firstStaff = await createSession("staff");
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
  await page.getByRole("alertdialog").getByRole("button", { name: "Save decision" }).click();
  await expect(decision.getByText("Eligible", { exact: true })).toBeVisible({ timeout: 30_000 });

  const manager = decision.getByLabel("Project manager");
  await expect(manager).toBeVisible({ timeout: 30_000 });
  await expect(manager).toHaveValue("");
  await expect(manager.locator("option")).not.toHaveCount(1, { timeout: 30_000 });
  const options = await manager.locator("option").evaluateAll((nodes) =>
    nodes.map((node) => ({ value: (node as HTMLOptionElement).value, label: node.textContent ?? "" })).filter((option) => option.value),
  );
  expect(options.length).toBeGreaterThan(1);
  const firstLabel = options[0]?.label ?? "";
  const chosenLabel = options.find((option) => option.label !== firstLabel)?.label ?? "";
  expect(chosenLabel).not.toBe("");
  expect(chosenLabel).not.toBe(firstLabel);
  await manager.selectOption({ label: chosenLabel });
  await expect(decision.getByRole("button", { name: "Sponsor" })).toBeEnabled();
  await decision.getByRole("button", { name: "Sponsor" }).click();
  await expect(page.getByRole("alertdialog")).toContainText(chosenLabel);
  await page.getByRole("alertdialog").getByRole("button", { name: "Sponsor", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/lab-projects\/lab_/, { timeout: 30_000 });
  const projectUrl = page.url();
  const home = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
  await expect(home.getByRole("heading", { level: 1, name: title })).toBeVisible({ timeout: 30_000 });
  await expect(home.getByText("Planning · In Development")).toBeVisible();
  await expect(home.getByText(`${chosenLabel} Project manager`)).toBeVisible();

  await applySession(author);
  await page.goto(projectUrl);
  const authorHome = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
  await expect(authorHome.getByText(`${author.userId}@example.com Owner`)).toBeVisible({ timeout: 30_000 });
  await expect(authorHome.getByText(`${chosenLabel} Project manager`)).toBeVisible();
  await expect(authorHome.getByText("Planning · In Development")).toBeVisible();

  await page.context().clearCookies();
  await page.goto(`/pitches/${live.slug}`);
  const publicPage = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
  await expect(publicPage.getByText("Sponsored by Musical Lab").first()).toBeVisible({ timeout: 30_000 });
  await expect(publicPage.locator('a[href*="/app/lab-projects"]')).toHaveCount(0);

  await applySession(author);
  await page.goto("/app/projects");
  await expect(page.getByRole("heading", { level: 1, name: "Not found" })).toBeVisible();
});
