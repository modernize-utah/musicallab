import { expect, test, main, type Session } from "./fixtures";

test("one beta packet opens polish, and release publishes a final version without changing the licensed song", async ({ page, createSession, applySession, seed }) => {
  test.setTimeout(660_000);
  let buyer: Session | null = null;
  let outsider: Session | null = null;
  const { staff, author, restrictions, project, song } = await seed.listedShow();

  buyer = await createSession("member");
  outsider = await createSession("member");
  await applySession(buyer);
  await page.goto(`/catalog/${project.slug}`);
  const show = main(page);
  await expect(show.getByText(restrictions, { exact: true })).toBeVisible({ timeout: 45_000 });
  await show.getByLabel("Company name").fill("Harbor High");
  await show.getByRole("button", { name: "Accept terms" }).click();
  await expect(page).toHaveURL(/\/app\/productions\//, { timeout: 45_000 });
  const production = main(page);
  await expect(production.getByRole("link", { name: "People" })).toBeVisible({ timeout: 45_000 });
  const licenseId = new URL(page.url()).pathname.split("/")[3];
  if (!buyer || !outsider) throw new Error("buyer session missing");

  await applySession(author);
  await page.goto(`/app/lab-projects/${project.id}/polish`);
  const instructions = main(page);
  await instructions.getByLabel("Instructions").fill("Tell us what to keep.");
  await page.getByRole("navigation", { name: "Project sections" }).getByRole("link", { name: "Overview" }).click();
  await expect(page.getByRole("heading", { name: "Discard unsaved changes?" })).toBeVisible();
  await page.getByRole("button", { name: "Stay" }).click();
  await expect(instructions.getByLabel("Instructions")).toHaveValue("Tell us what to keep.");
  await instructions.getByRole("button", { name: "Save instructions" }).click();
  await expect(instructions.getByText("Instructions saved.", { exact: true })).toBeVisible({ timeout: 45_000 });

  await applySession(buyer);
  await page.goto(`/app/productions/${licenseId}/feedback`);
  const feedback = main(page);
  await expect(feedback.getByText("Tell us what to keep.", { exact: true })).toBeVisible({ timeout: 45_000 });
  await expect(feedback.getByText("Verse", { exact: true })).toBeVisible();
  await feedback.getByLabel("Overall").fill("The harbor number runs long.");
  await expect(feedback.getByText("You have unsaved changes.")).toBeVisible();
  await page.getByRole("navigation", { name: "Production sections" }).getByRole("link", { name: "People" }).click();
  await expect(page.getByRole("alertdialog", { name: "Discard unsaved changes?" })).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Stay" }).click();
  await expect(feedback.getByLabel("Overall")).toHaveValue("The harbor number runs long.");
  await feedback.getByRole("button", { name: "Submit feedback" }).click();
  await expect(feedback.getByText("Feedback sent.", { exact: true })).toBeVisible({ timeout: 45_000 });

  await applySession(author);
  expect((await page.request.patch(`/api/bff/lab-projects/${project.id}/songs/${song.id}`, { data: { title: "Verse revised" } })).ok()).toBeTruthy();
  await page.goto(`/app/lab-projects/${project.id}/polish`);
  const polish = main(page);
  await polish.getByRole("button", { name: "Enter polish" }).click();
  await expect(polish.getByText("The project is in polish.", { exact: true })).toBeVisible({ timeout: 45_000 });
  const songRow = polish.getByRole("listitem").filter({ hasText: "Verse revised" });
  await songRow.getByLabel("Mark").selectOption("shorten");
  await songRow.getByRole("button", { name: "Save mark" }).click();
  await expect(polish.getByText("Mark saved.", { exact: true })).toBeVisible({ timeout: 45_000 });
  await polish.getByRole("button", { name: "Confirm marks" }).click();
  await expect(polish.getByText("Owner confirmed.", { exact: true })).toBeVisible({ timeout: 45_000 });

  await applySession(staff);
  await page.goto(`/app/lab-projects/${project.id}/polish`);
  const releaseDesk = main(page);
  await releaseDesk.getByRole("button", { name: "Confirm marks" }).click();
  await expect(releaseDesk.getByText("Project manager confirmed.", { exact: true })).toBeVisible({ timeout: 45_000 });
  const revised = releaseDesk.getByRole("listitem").filter({ hasText: "Verse revised" });
  await revised.getByLabel("Mark").selectOption("cut");
  await revised.getByRole("button", { name: "Save mark" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Save mark" }).click();
  await expect(releaseDesk.getByText("Owner has not confirmed.", { exact: true })).toBeVisible({ timeout: 45_000 });
  await expect(releaseDesk.getByText("Project manager has not confirmed.", { exact: true })).toBeVisible();
  await expect(releaseDesk.getByRole("button", { name: "Release" })).toBeDisabled();
  await releaseDesk.getByRole("button", { name: "Confirm marks" }).click();
  await expect(releaseDesk.getByText("Project manager confirmed.", { exact: true })).toBeVisible({ timeout: 45_000 });

  await applySession(author);
  await page.goto(`/app/lab-projects/${project.id}/polish`);
  const ownerAgain = main(page);
  await ownerAgain.getByRole("button", { name: "Confirm marks" }).click();
  await expect(ownerAgain.getByText("Owner confirmed.", { exact: true })).toBeVisible({ timeout: 45_000 });

  await applySession(staff);
  await page.goto(`/app/lab-projects/${project.id}/polish`);
  const releasing = main(page);
  await releasing.getByRole("button", { name: "Release" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Release", exact: true }).click();
  await expect(releasing.getByText("Final version published.", { exact: true })).toBeVisible({ timeout: 45_000 });
  await expect(releasing.getByText("Final", { exact: true })).toBeVisible();
  await expect(releasing.getByRole("listitem").filter({ hasText: "final" })).toBeVisible();

  await applySession(buyer);
  await page.goto(`/app/productions/${licenseId}/feedback`);
  const copy = main(page);
  await expect(copy.getByText("Verse", { exact: true })).toBeVisible({ timeout: 45_000 });
  await expect(copy.getByText("Verse revised")).toHaveCount(0);
});
