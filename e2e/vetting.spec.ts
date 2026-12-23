import { randomBytes } from "node:crypto";
import { expect, test, json, upload } from "./fixtures";

test("members review the demo and both leads move the project into beta prep", async ({ page, createSession, applySession }) => {
  test.setTimeout(420_000);
  const staff = await createSession("staff");
  const author = await createSession("member");
  const rater = await createSession("member");
  const title = `Vet ${randomBytes(4).toString("hex")}`;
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
    (await page.request.post(`/api/bff/staff/contributions/${campaign.campaign.pledged[0].id}/paid`, { data: { reference: "zeffy-vet" } })).ok(),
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
  await upload(page, `/api/bff/lab-projects/${project.id}/demo-slots`, { slot: "book", label: "Book", authorship: "human" }, { name: "book.pdf", mimeType: "application/pdf", buffer: pdf });
  await upload(page, `/api/bff/lab-projects/${project.id}/demo-slots`, { slot: "melody_sheet", songId: song.id, label: "Melody", authorship: "human" }, { name: "melody.pdf", mimeType: "application/pdf", buffer: pdf });
  await upload(page, `/api/bff/lab-projects/${project.id}/demo-slots`, { slot: "demo_audio", songId: song.id, label: "Vocal", authorship: "ai_demo" }, { name: "demo.mp3", mimeType: "audio/mpeg", buffer: audio });
  await upload(page, `/api/bff/lab-projects/${project.id}/demo-slots`, { slot: "backing_track", songId: song.id, label: "Band", authorship: "human" }, { name: "band.mp3", mimeType: "audio/mpeg", buffer: audio });
  await applySession(author);
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/demo-package/accept`)).ok()).toBeTruthy();
  await applySession(staff);
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/demo-package/accept`)).ok()).toBeTruthy();

  await page.goto(`/app/lab-projects/${project.id}/vetting`);
  const desk = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Vetting" }) });
  await expect(desk.getByLabel("Audience")).toBeVisible({ timeout: 45_000 });
  await desk.getByLabel("Audience").selectOption("public");
  const started = page.waitForResponse((response) => response.url().includes("/vetting/rounds") && response.ok(), { timeout: 45_000 });
  await desk.getByRole("button", { name: "Start round" }).click();
  await started;
  const book = desk.locator("section").filter({ has: page.getByRole("heading", { name: "Book" }) });
  await book.getByLabel("Minimum reviews").fill("1");
  await book.getByLabel("Minimum score").fill("");
  await book.getByRole("checkbox", { name: "Require a comment" }).check();
  const bookSaved = page.waitForResponse((response) => response.url().includes("/vetting/rules") && response.ok(), { timeout: 45_000 });
  await book.getByRole("button", { name: "Save rule" }).click();
  await bookSaved;
  await book.getByLabel("Minimum reviews").fill("2");
  await expect(desk.getByText("You have unsaved changes.")).toBeVisible();
  await page.getByRole("navigation", { name: "Project sections" }).getByRole("link", { name: "Overview" }).click();
  await expect(page.getByRole("alertdialog", { name: "Discard unsaved changes?" })).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Stay" }).click();
  await expect(book.getByLabel("Minimum reviews")).toHaveValue("2");
  const tighter = page.waitForResponse((response) => response.url().includes("/vetting/rules") && response.ok(), { timeout: 45_000 });
  await book.getByRole("button", { name: "Save rule" }).click();
  await tighter;
  await page.reload();
  await expect(desk.getByRole("button", { name: "Enter Beta prep" })).toBeDisabled();
  await expect(desk.getByText(/Enter Beta prep waits until/)).toBeVisible();
  const savedBook = desk.locator("section").filter({ has: page.getByRole("heading", { name: "Book" }) });
  await expect(savedBook.getByLabel("Minimum reviews")).toHaveValue("2", { timeout: 45_000 });
  await savedBook.getByLabel("Minimum reviews").fill("1");
  const restored = page.waitForResponse((response) => response.url().includes("/vetting/rules") && response.ok(), { timeout: 45_000 });
  await savedBook.getByRole("button", { name: "Save rule" }).click();
  await restored;
  const verse = desk.locator("section").filter({ has: page.getByRole("heading", { name: "Verse" }) });
  await verse.getByLabel("Minimum reviews").fill("1");
  await verse.getByLabel("Minimum score").fill("");
  await verse.getByRole("checkbox", { name: "Require a comment" }).check();
  const verseSaved = page.waitForResponse((response) => response.url().includes("/vetting/rules") && response.ok(), { timeout: 45_000 });
  await verse.getByRole("button", { name: "Save rule" }).click();
  await verseSaved;

  await applySession(rater);
  await page.goto(`/vetting/${project.slug}`);
  const review = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
  await expect(review.getByText("Vetting is open.")).toBeVisible({ timeout: 45_000 });
  await review.getByRole("link", { name: "Go to the review" }).click();
  const bookReview = review.locator("form").filter({ has: page.getByRole("heading", { name: "Book" }) });
  await bookReview.getByLabel("Score").selectOption("5");
  await bookReview.getByLabel("Comment").fill("The book holds together.");
  await expect(review.getByText("You have unsaved changes.")).toBeVisible();
  await review.getByRole("link", { name: "Go to the review" }).click();
  await expect(page.getByRole("alertdialog", { name: "Discard unsaved changes?" })).toHaveCount(0);
  await page.getByRole("link", { name: "Musical Lab" }).click();
  await expect(page.getByRole("alertdialog", { name: "Discard unsaved changes?" })).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Stay" }).click();
  await expect(bookReview.getByLabel("Comment")).toHaveValue("The book holds together.");
  await bookReview.getByRole("button", { name: "Submit review" }).click();
  await expect(bookReview.getByText("Review saved.")).toBeVisible({ timeout: 45_000 });
  const verseReview = review.locator("form").filter({ has: page.getByRole("heading", { name: "Verse" }) });
  await verseReview.getByLabel("Score").selectOption("5");
  await verseReview.getByLabel("Comment").fill("The melody is clear.");
  await verseReview.getByRole("button", { name: "Submit review" }).click();
  await expect(verseReview.getByText("Review saved.")).toBeVisible({ timeout: 45_000 });

  await applySession(author);
  await page.goto(`/app/lab-projects/${project.id}/vetting`);
  const owner = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Vetting" }) });
  await owner.getByRole("button", { name: "Approve Book" }).click();
  await expect(owner.getByText("Owner approved").first()).toBeVisible({ timeout: 45_000 });
  await owner.getByRole("button", { name: "Approve Verse" }).click();
  await expect(owner.locator("section").filter({ has: page.getByRole("heading", { name: "Verse" }) }).getByText("Owner approved")).toBeVisible({ timeout: 45_000 });

  await applySession(staff);
  await page.goto(`/app/lab-projects/${project.id}/vetting`);
  const manager = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Vetting" }) });
  await manager.getByRole("button", { name: "Approve Book" }).click();
  await manager.getByRole("button", { name: "Approve Verse" }).click();
  await expect(manager.getByRole("button", { name: "Enter Beta prep" })).toBeEnabled({ timeout: 45_000 });
  await manager.getByRole("button", { name: "Enter Beta prep" }).click();
  await expect(manager.getByText("Beta prep")).toBeVisible({ timeout: 45_000 });
});
