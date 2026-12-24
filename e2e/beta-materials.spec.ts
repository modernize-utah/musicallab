import { randomBytes } from "node:crypto";
import type { Locator, Page } from "@playwright/test";
import { expect, test, json } from "./fixtures";

async function uploadDemo(page: Page, projectId: string, fields: Record<string, string>, file: { name: string; mimeType: string; buffer: Buffer }) {
  const response = await page.request.post(`/api/bff/lab-projects/${projectId}/demo-slots`, {
    multipart: { file, ...fields },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
}

async function uploadBeta(form: Locator, fileLabel: string, file: { name: string; mimeType: string; buffer: Buffer }, authorship?: string) {
  const reveal = form.getByRole("button", { name: /^(Choose a file for|Replace) / });
  if (await reveal.count()) await reveal.click();
  if (authorship) {
    await form.getByLabel("Authorship").selectOption(authorship);
  }
  await form.getByRole("checkbox", { name: "A person made this file, and AI was not used to create any part of it." }).check();
  await form.getByLabel(fileLabel).setInputFiles(file);
  await form.getByRole("button", { name: /^Upload / }).click();
}

test("both leads accept human beta files and an AI demo is refused", async ({ page, createSession, applySession }) => {
  test.setTimeout(420_000);
  const staff = await createSession("staff");
  const author = await createSession("member");
  const rater = await createSession("member");
  const title = `Beta ${randomBytes(4).toString("hex")}`;
  const pdf = Buffer.from("%PDF-1.1\n%%EOF\n");
  const audio = Buffer.from([0xff, 0xfb, 0x90, 0x00]);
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
    (await page.request.post(`/api/bff/staff/contributions/${campaign.campaign.pledged[0].id}/paid`, { data: { reference: "zeffy-beta" } })).ok(),
  ).toBeTruthy();
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/campaign/confirm-providers`)).ok()).toBeTruthy();
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/campaign/open-demo`)).ok()).toBeTruthy();
  const { act } = (await json(await page.request.post(`/api/bff/lab-projects/${project.id}/acts`, { data: { title: "Act 1" } }))) as { act: { id: string } };
  const { scene } = (await json(
    await page.request.post(`/api/bff/lab-projects/${project.id}/acts/${act.id}/scenes`, { data: { title: "Opening" } }),
  )) as { scene: { id: string } };
  const { song } = (await json(
    await page.request.post(`/api/bff/lab-projects/${project.id}/songs`, { data: { sceneId: scene.id, title: "Verse" } }),
  )) as { song: { id: string } };
  await uploadDemo(page, project.id, { slot: "book", label: "Book", authorship: "human" }, { name: "book.pdf", mimeType: "application/pdf", buffer: pdf });
  await uploadDemo(page, project.id, { slot: "melody_sheet", songId: song.id, label: "Melody", authorship: "human" }, { name: "melody.pdf", mimeType: "application/pdf", buffer: pdf });
  await uploadDemo(page, project.id, { slot: "demo_audio", songId: song.id, label: "Vocal", authorship: "ai_demo" }, { name: "demo.mp3", mimeType: "audio/mpeg", buffer: audio });
  await uploadDemo(page, project.id, { slot: "backing_track", songId: song.id, label: "Band", authorship: "human" }, { name: "band.mp3", mimeType: "audio/mpeg", buffer: audio });
  await applySession(author);
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/demo-package/accept`)).ok()).toBeTruthy();
  await applySession(staff);
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/demo-package/accept`)).ok()).toBeTruthy();
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/rounds`, { data: { audience: "public", snapshot: false } })).ok()).toBeTruthy();
  expect(
    (await page.request.put(`/api/bff/lab-projects/${project.id}/vetting/rules`, { data: { targetType: "book", minReviews: 1, requireComment: true } })).ok(),
  ).toBeTruthy();
  expect(
    (
      await page.request.put(`/api/bff/lab-projects/${project.id}/vetting/rules`, {
        data: { targetType: "song", songId: song.id, minReviews: 1, requireComment: true },
      })
    ).ok(),
  ).toBeTruthy();
  await applySession(rater);
  expect(
    (await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/reviews`, { data: { targetType: "book", score: 5, body: "The book holds." } })).ok(),
  ).toBeTruthy();
  expect(
    (
      await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/reviews`, {
        data: { targetType: "song", songId: song.id, score: 5, body: "The song holds." },
      })
    ).ok(),
  ).toBeTruthy();
  await applySession(author);
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/approvals`, { data: { targetType: "book" } })).ok()).toBeTruthy();
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/approvals`, { data: { targetType: "song", songId: song.id } })).ok()).toBeTruthy();
  await applySession(staff);
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/approvals`, { data: { targetType: "book" } })).ok()).toBeTruthy();
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/approvals`, { data: { targetType: "song", songId: song.id } })).ok()).toBeTruthy();
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/enter-beta-prep`)).ok()).toBeTruthy();

  await applySession(author);
  await page.goto(`/app/lab-projects/${project.id}/beta`);
  const desk = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Beta materials" }) });
  await expect(desk.getByText("The app will not generate these files.")).toBeVisible({ timeout: 45_000 });
  const example = desk.locator("form").filter({ has: page.getByRole("heading", { name: "Example track" }) });
  await expect(example.getByRole("combobox", { name: "Authorship" })).toHaveCount(0);
  const refused = await page.request.post(`/api/bff/lab-projects/${project.id}/beta-slots`, {
    multipart: {
      file: { name: "demo.mp3", mimeType: "audio/mpeg", buffer: audio },
      slot: "example_track",
      songId: song.id,
      label: "Example",
      authorship: "ai_demo",
      humanConfirmed: "true",
    },
  });
  expect(refused.ok()).toBeFalsy();
  expect(await refused.text()).toContain("That authorship is not allowed");
  await expect(example.getByText("Missing")).toBeVisible();

  const book = desk.locator("form").filter({ has: page.getByRole("heading", { name: "Book", level: 3 }) });
  await uploadBeta(book, "Book", { name: "book.pdf", mimeType: "application/pdf", buffer: pdf });
  await expect(book.getByText("Saved Book")).toBeVisible({ timeout: 45_000 });
  const arrangement = desk.locator("form").filter({ has: page.getByRole("heading", { name: "Arrangement" }) });
  await uploadBeta(arrangement, "Arrangement for Verse", { name: "score.pdf", mimeType: "application/pdf", buffer: pdf });
  await expect(arrangement.getByText("Saved Arrangement")).toBeVisible({ timeout: 45_000 });
  const rehearsal = desk.locator("form").filter({ has: page.getByRole("heading", { name: "Rehearsal score" }) });
  await uploadBeta(rehearsal, "Rehearsal score for Verse", { name: "rehearsal.pdf", mimeType: "application/pdf", buffer: pdf });
  await expect(rehearsal.getByText("Saved Rehearsal score")).toBeVisible({ timeout: 45_000 });
  await uploadBeta(example, "Example track for Verse", { name: "example.mp3", mimeType: "audio/mpeg", buffer: audio });
  await expect(example.getByText("Saved Example track")).toBeVisible({ timeout: 45_000 });
  const backing = desk.locator("form").filter({ has: page.getByRole("heading", { name: "Backing track" }) });
  await uploadBeta(backing, "Backing track for Verse", { name: "band.mp3", mimeType: "audio/mpeg", buffer: audio });
  await expect(backing.getByText("Saved Backing track")).toBeVisible({ timeout: 45_000 });
  await desk.getByRole("button", { name: "Accept as owner" }).click();
  await expect(desk.getByText("Owner accepted")).toBeVisible({ timeout: 45_000 });

  await applySession(staff);
  await page.goto(`/app/lab-projects/${project.id}/beta`);
  const manager = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Beta materials" }) });
  await manager.getByRole("button", { name: "Accept as project manager" }).click();
  await expect(manager.getByText("Beta production · Beta")).toBeVisible({ timeout: 45_000 });
});
