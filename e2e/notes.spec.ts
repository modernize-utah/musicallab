import { randomBytes } from "node:crypto";
import { expect, test } from "./fixtures";

test("the owner adds a director note and a private logo, and a signed-out request is refused", async ({ page, request, createSession, applySession }) => {
  test.setTimeout(240_000);
  const staff = await createSession("staff");
  const author = await createSession("member");
  const rater = await createSession("member");
  const title = `Notes ${randomBytes(4).toString("hex")}`;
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
  const act = await page.request.post(`/api/bff/lab-projects/${project.id}/acts`, { data: { title: "Act I" } });
  expect(act.ok()).toBeTruthy();
  const { act: createdAct } = (await act.json()) as { act: { id: string } };
  const scene = await page.request.post(`/api/bff/lab-projects/${project.id}/acts/${createdAct.id}/scenes`, { data: { title: "Opening" } });
  expect(scene.ok()).toBeTruthy();

  await page.goto(`/app/lab-projects/${project.id}/script`);
  const script = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Working script" }) });
  const opening = script.getByRole("article");
  await expect(opening.getByLabel("Director note")).toBeVisible({ timeout: 30_000 });
  await opening.getByLabel("Director note").fill("Keep the lights low");
  await opening.getByRole("button", { name: "Add note" }).click();
  await expect(script.getByText("Keep the lights low")).toBeVisible({ timeout: 30_000 });

  await page.goto(`/app/lab-projects/${project.id}/assets`);
  const library = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Assets" }) });
  await expect(library.getByLabel("Label")).toBeVisible({ timeout: 30_000 });
  await library.getByLabel("Asset file").setInputFiles({
    name: "logo.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("logo"),
  });
  await library.getByLabel("Label").fill("main logo");
  await library.getByLabel("Tags").fill("branding");
  await library.getByRole("button", { name: "Upload" }).click();
  const link = library.getByRole("link", { name: "main logo" });
  await expect(link).toBeVisible({ timeout: 30_000 });
  await expect(library.getByText("branding")).toBeVisible();
  const href = await link.getAttribute("href");
  expect(href).toBeTruthy();
  const hidden = await request.get(href ?? "");
  expect(hidden.status()).toBe(401);
});

test("a notes load error offers retry and does not show the empty state", async ({ page, createSession, applySession }) => {
  const member = await createSession("member");
  await applySession(member);
  await page.route("**/api/bff/notes", (route) => route.fulfill({ status: 500, body: JSON.stringify({ error: "Notes could not be loaded" }) }));
  await page.goto("/app/notes");
  await expect(page.getByRole("main").getByRole("button", { name: "Try again" })).toBeVisible({ timeout: 45_000 });
  await expect(page.getByRole("main").getByText("No notes yet")).toHaveCount(0);
});
