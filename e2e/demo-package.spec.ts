import { randomBytes } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, json } from "./fixtures";

test("the owner and project manager check off a complete demo package", async ({ page, createSession, applySession }) => {
  test.setTimeout(360_000);
  const staff = await createSession("staff");
  const author = await createSession("member");
  const rater = await createSession("member");
  const title = `Demo ${randomBytes(4).toString("hex")}`;
  const dir = mkdtempSync(join(tmpdir(), "musical-demo-"));
  const pdf = join(dir, "melody.pdf");
  const audio = join(dir, "demo.mp3");
  writeFileSync(pdf, "%PDF-1.1\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
  writeFileSync(audio, Buffer.from([0xff, 0xfb, 0x90, 0x00]));
  await applySession(staff);

  await applySession(author);
  const { pitch } = (await json(await page.request.post("/api/bff/pitches", { data: { title } }))) as { pitch: { id: string } };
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
  const { project } = (await json(
    await page.request.post(`/api/bff/staff/pitches/${pitch.id}/sponsor`, { data: { projectManagerUserId: staff.userId } }),
  )) as { project: { id: string; slug: string } };

  expect(
    (
      await page.request.post(`/api/bff/lab-projects/${project.id}/needs`, {
        data: { category: "music", title: "Arranging", fulfillment: "paid", quantity: 1, unit: "hour", rateCents: 5000, providerUserId: rater.userId },
      })
    ).ok(),
  ).toBeTruthy();
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/milestones`, { data: { title: "Demo funds", kind: "funding" } })).ok()).toBeTruthy();
  expect((await page.request.put(`/api/bff/lab-projects/${project.id}/campaign`, { data: { story: "Help us record the demo." } })).ok()).toBeTruthy();
  const { package: offer } = (await json(
    await page.request.post(`/api/bff/lab-projects/${project.id}/campaign/packages`, {
      data: { name: "Tickets for two", priceCents: 5000, inventory: 2, perks: [{ type: "tickets", quantity: 2 }] },
    }),
  )) as { package: { id: string } };
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/campaign/publish`)).ok()).toBeTruthy();

  await applySession(rater);
  expect((await page.request.post(`/api/bff/campaigns/${project.slug}/pledges`, { data: { packageId: offer.id } })).ok()).toBeTruthy();
  await applySession(staff);
  const campaign = (await json(await page.request.get(`/api/bff/lab-projects/${project.id}/campaign`))) as {
    campaign: { pledged: Array<{ id: string }> };
  };
  expect(
    (await page.request.post(`/api/bff/staff/contributions/${campaign.campaign.pledged[0].id}/paid`, { data: { reference: "zeffy-demo" } })).ok(),
  ).toBeTruthy();
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/campaign/confirm-providers`)).ok()).toBeTruthy();
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/campaign/open-demo`)).ok()).toBeTruthy();

  const { act } = (await json(await page.request.post(`/api/bff/lab-projects/${project.id}/acts`, { data: { title: "Act 1" } }))) as { act: { id: string } };
  const { scene } = (await json(
    await page.request.post(`/api/bff/lab-projects/${project.id}/acts/${act.id}/scenes`, { data: { title: "Opening" } }),
  )) as { scene: { id: string } };
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/songs`, { data: { sceneId: scene.id, title: "Verse" } })).ok()).toBeTruthy();

  await page.goto(`/app/lab-projects/${project.id}/demo`);
  const demo = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Demo package" }) });
  await expect(demo.getByRole("heading", { name: "Verse" })).toBeVisible({ timeout: 45_000 });

  const book = demo.locator("form").filter({ has: page.getByRole("heading", { name: "Book" }) });
  await book.getByRole("button", { name: "Choose a file for Book" }).click();
  await book.getByLabel("Book file").setInputFiles(pdf);
  await expect(demo.getByText("You have unsaved changes.")).toBeVisible();
  await page.getByRole("navigation", { name: "Project sections" }).getByRole("link", { name: "Overview" }).click();
  await expect(page.getByRole("alertdialog", { name: "Discard unsaved changes?" })).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Stay" }).click();
  await expect(book.getByRole("button", { name: "Upload book" })).toBeEnabled();
  await book.getByRole("button", { name: "Upload book" }).click();
  await expect(book.getByText("Saved Book as human")).toBeVisible({ timeout: 45_000 });

  const melody = demo.locator("form").filter({ has: page.getByRole("heading", { name: "Melody sheet" }) });
  await melody.getByRole("button", { name: "Choose a file for Melody sheet" }).click();
  await melody.getByLabel("Melody sheet for this song").setInputFiles(pdf);
  await melody.getByRole("button", { name: "Upload melody sheet" }).click();
  await expect(melody.getByText("Saved Melody sheet as human")).toBeVisible({ timeout: 45_000 });

  const recording = demo.locator("form").filter({ has: page.getByRole("heading", { name: "Demo recording" }) });
  await recording.getByRole("button", { name: "Choose a file for Demo recording" }).click();
  await recording.getByLabel("Authorship").selectOption("ai_demo");
  await recording.getByLabel("Demo recording for this song").setInputFiles(audio);
  await recording.getByRole("button", { name: "Upload demo recording" }).click();
  await expect(recording.getByText("Saved Demo recording as AI demo")).toBeVisible({ timeout: 45_000 });

  const backing = demo.locator("form").filter({ has: page.getByRole("heading", { name: "Backing track" }) });
  await backing.getByRole("button", { name: "Choose a file for Backing track" }).click();
  await backing.getByLabel("Backing track for this song").setInputFiles(audio);
  await backing.getByRole("button", { name: "Upload backing track" }).click();
  await expect(backing.getByText("Saved Backing track as human")).toBeVisible({ timeout: 45_000 });

  await applySession(author);
  await page.goto(`/app/lab-projects/${project.id}/demo`);
  const owner = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Demo package" }) });
  await owner.getByRole("button", { name: "Accept as owner" }).click();
  await expect(owner.getByText("Owner accepted")).toBeVisible({ timeout: 45_000 });
  const ownerBook = owner.locator("form").filter({ has: page.getByRole("heading", { name: "Book" }) });
  await ownerBook.getByRole("button", { name: "Replace Book" }).click();
  await ownerBook.getByLabel("Book file").setInputFiles(pdf);
  await ownerBook.getByRole("button", { name: "Upload book" }).click();
  await expect(owner.getByText("Owner has not accepted")).toBeVisible({ timeout: 45_000 });
  await expect(owner.getByText("Project manager has not accepted")).toBeVisible();
  await expect(owner.getByRole("list", { name: "Still needed" })).toContainText("Owner acceptance");
  await owner.getByRole("button", { name: "Accept as owner" }).click();
  await expect(owner.getByText("Owner accepted")).toBeVisible({ timeout: 45_000 });

  await applySession(staff);
  await page.goto(`/app/lab-projects/${project.id}/demo`);
  const manager = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Demo package" }) });
  await manager.getByRole("button", { name: "Accept as project manager" }).click();
  await expect(manager.getByText("Demo vetting")).toBeVisible({ timeout: 45_000 });
  await expect(manager.getByText("Being Vetted")).toBeVisible();
});
