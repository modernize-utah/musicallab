import { randomBytes } from "node:crypto";
import { expect, test } from "./fixtures";

test("the owner writes a dialog line that shows the character name, and delete is refused", async ({ page, createSession, applySession }) => {
  test.setTimeout(240_000);
  const staff = await createSession("staff");
  const author = await createSession("member");
  const rater = await createSession("member");
  const title = `Script ${randomBytes(4).toString("hex")}`;
  await applySession(author);
  const created = await page.request.post("/api/bff/pitches", { data: { title } });
  expect(created.ok()).toBeTruthy();
  const { pitch } = (await created.json()) as { pitch: { id: string } };
  expect((await page.request.post(`/api/bff/pitches/${pitch.id}/publish`)).ok()).toBeTruthy();

  await applySession(rater);
  expect((await page.request.put(`/api/bff/pitches/${pitch.id}/rating`, { data: { score: 5 } })).ok()).toBeTruthy();

  await applySession(staff);
  expect(
    (
      await page.request.put(`/api/bff/staff/pitches/${pitch.id}/decision`, {
        data: { score: 4, decision: "greenlit", tosCompliant: true, comment: "Ready" },
      })
    ).ok(),
  ).toBeTruthy();
  const sponsored = await page.request.post(`/api/bff/staff/pitches/${pitch.id}/sponsor`, {
    data: { projectManagerUserId: staff.userId },
  });
  expect(sponsored.ok()).toBeTruthy();
  const { project } = (await sponsored.json()) as { project: { id: string } };

  await applySession(author);
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/characters`, { data: { name: "Ada" } })).ok()).toBeTruthy();

  await page.goto(`/app/lab-projects/${project.id}/script`);
  const script = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Working script" }) });
  await expect(script.getByText("No acts yet.")).toBeVisible({ timeout: 30_000 });
  await script.getByLabel("Act title").fill("Act I");
  await script.getByRole("button", { name: "Add act" }).click();
  await expect(script.getByRole("heading", { name: "Act I" })).toBeVisible({ timeout: 30_000 });

  await script.getByLabel("Scene title").fill("Opening");
  await script.getByRole("button", { name: "Add scene" }).click();
  await expect(script.getByRole("heading", { name: "Opening" })).toBeVisible({ timeout: 30_000 });

  await script.getByLabel("Speaker").selectOption({ label: "Ada" });
  await script.getByLabel("Line").fill("hello");
  await page.getByRole("navigation", { name: "Project sections" }).getByRole("link", { name: "Overview" }).click();
  await expect(page.getByRole("heading", { name: "Discard unsaved changes?" })).toBeVisible();
  await page.getByRole("button", { name: "Stay" }).click();
  await expect(script.getByLabel("Line")).toHaveValue("hello");
  await script.getByRole("button", { name: "Add dialog" }).click();
  await expect(script.getByText("Ada hello")).toBeVisible({ timeout: 30_000 });
  await expect(script.getByText("[[character:")).toHaveCount(0);

  await page.goto(`/app/lab-projects/${project.id}`);
  const home = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
  await expect(home.getByRole("button", { name: "Delete Ada" })).toBeVisible({ timeout: 30_000 });
  await home.getByRole("button", { name: "Delete Ada" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(home.getByRole("alert")).toContainText("Opening", { timeout: 30_000 });
  await expect(home.getByRole("button", { name: "Delete Ada" })).toBeVisible();
});
