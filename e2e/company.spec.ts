import { randomBytes } from "node:crypto";
import { expect, test } from "./fixtures";

test("the owner records credits, characters, ensembles, and locations, and a voter can read them", async ({ page, createSession, applySession }) => {
  test.setTimeout(240_000);
  const staff = await createSession("staff");
  const author = await createSession("member");
  const voter = await createSession("member");
  const title = `Company ${randomBytes(4).toString("hex")}`;
  await applySession(author);
  const created = await page.request.post("/api/bff/pitches", { data: { title } });
  expect(created.ok()).toBeTruthy();
  const { pitch } = (await created.json()) as { pitch: { id: string } };
  expect((await page.request.post(`/api/bff/pitches/${pitch.id}/publish`)).ok()).toBeTruthy();

  await applySession(voter);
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
  await page.goto(`/app/lab-projects/${project.id}`);
  const home = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
  await expect(home.getByRole("heading", { name: title })).toBeVisible({ timeout: 30_000 });
  await expect(home.getByText("No characters yet.")).toBeVisible({ timeout: 30_000 });

  await home.getByLabel("Credit kind").selectOption("book");
  await home.getByLabel("Credit name").fill("Ada Lovelace");
  await home.getByRole("button", { name: "Add credit" }).click();
  await expect(home.getByText("Book Ada Lovelace")).toBeVisible({ timeout: 30_000 });

  await home.getByLabel("Character name").fill("Ada");
  await home.getByRole("button", { name: "Add character" }).click();
  await expect(home.getByText("Ada", { exact: true })).toBeVisible({ timeout: 30_000 });

  await home.getByLabel("Ensemble name").fill("Townsfolk");
  await home.getByRole("button", { name: "Add ensemble" }).click();
  await expect(home.getByText("Townsfolk", { exact: true })).toBeVisible({ timeout: 30_000 });

  await home.getByLabel("Location name").fill("Harbor");
  await home.getByRole("button", { name: "Add location" }).click();
  await expect(home.getByText("Harbor", { exact: true })).toBeVisible({ timeout: 30_000 });

  const invited = await page.request.post(`/api/bff/lab-projects/${project.id}/invites`, {
    data: { email: `${voter.userId}@example.com`, role: "voter" },
  });
  expect(invited.ok()).toBeTruthy();
  const { invite } = (await invited.json()) as { invite: { path: string } };
  const token = invite.path.split("/").pop() ?? "";

  await applySession(voter);
  expect((await page.request.post("/api/bff/lab-projects/invites/accept", { data: { token } })).ok()).toBeTruthy();
  await page.goto(`/app/lab-projects/${project.id}`);
  const reader = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
  await expect(reader.getByText("Book Ada Lovelace")).toBeVisible({ timeout: 30_000 });
  await expect(reader.getByText("Ada", { exact: true })).toBeVisible();
  await expect(reader.getByText("Townsfolk", { exact: true })).toBeVisible();
  await expect(reader.getByText("Harbor", { exact: true })).toBeVisible();
  await expect(reader.getByRole("button", { name: "Add credit" })).toHaveCount(0);
  await expect(reader.getByRole("button", { name: "Add character" })).toHaveCount(0);
  await expect(reader.getByRole("button", { name: "Add ensemble" })).toHaveCount(0);
  await expect(reader.getByRole("button", { name: "Add location" })).toHaveCount(0);
  await expect(reader.getByLabel("Character name")).toHaveCount(0);
});
