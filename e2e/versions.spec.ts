import { randomBytes } from "node:crypto";
import { expect, test } from "./fixtures";

test("a snapshot keeps the character name from that moment", async ({ page, createSession, applySession }) => {
  test.setTimeout(240_000);
  const staff = await createSession("staff");
  const author = await createSession("member");
  const rater = await createSession("member");
  const title = `Versions ${randomBytes(4).toString("hex")}`;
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
  const character = await page.request.post(`/api/bff/lab-projects/${project.id}/characters`, { data: { name: "Ada" } });
  expect(character.ok()).toBeTruthy();
  const { character: ada } = (await character.json()) as { character: { id: string } };
  const act = await page.request.post(`/api/bff/lab-projects/${project.id}/acts`, { data: { title: "Act I" } });
  expect(act.ok()).toBeTruthy();
  const { act: createdAct } = (await act.json()) as { act: { id: string } };
  const scene = await page.request.post(`/api/bff/lab-projects/${project.id}/acts/${createdAct.id}/scenes`, { data: { title: "Opening" } });
  expect(scene.ok()).toBeTruthy();
  const { scene: opening } = (await scene.json()) as { scene: { id: string } };
  const line = await page.request.post(`/api/bff/lab-projects/${project.id}/scenes/${opening.id}/contents`, {
    data: { kind: "dialog", body: `[[character:${ada.id}]] hello` },
  });
  expect(line.ok()).toBeTruthy();

  await page.goto(`/app/lab-projects/${project.id}`);
  const home = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
  await expect(home.getByRole("button", { name: "Snapshot" })).toBeVisible({ timeout: 30_000 });
  await home.getByRole("button", { name: "Snapshot" }).click();
  const versionLink = home.getByRole("link", { name: "Version 1" });
  await expect(versionLink).toBeVisible({ timeout: 30_000 });
  const versionHref = await versionLink.getAttribute("href");

  await home.getByRole("button", { name: "Edit Ada" }).click();
  await home.getByLabel("Character name").fill("Bea");
  await home.getByRole("button", { name: "Save character" }).click();
  await expect(home.getByRole("button", { name: "Edit Bea" })).toBeVisible({ timeout: 30_000 });

  await page.goto(`/app/lab-projects/${project.id}/script`);
  const script = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Working script" }) });
  await expect(script.getByText("Bea hello")).toBeVisible({ timeout: 30_000 });

  await page.goto(versionHref ?? "");
  const frozen = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Version 1" }) });
  await expect(frozen.getByText("Ada hello")).toBeVisible({ timeout: 30_000 });
  await expect(frozen.getByText("Bea hello")).toHaveCount(0);
});
