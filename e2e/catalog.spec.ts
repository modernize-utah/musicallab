import { randomBytes } from "node:crypto";
import { expect, test, json, main, upload } from "./fixtures";

test("both leads confirm beta terms and a public show appears in the catalog", async ({ page, createSession, applySession }) => {
  test.setTimeout(660_000);
  const staff = await createSession("staff");
  const author = await createSession("member");
  const rater = await createSession("member");
  const title = `Harbor ${randomBytes(4).toString("hex")}`;
  const hidden = `Hidden ${randomBytes(4).toString("hex")}`;
  const premise = "A harbor town learns a new song.";
  const restrictions = "Credit the authors. No recording.";
  const pdf = Buffer.from("%PDF-1.1\n%%EOF\n");
  const audio = Buffer.from([0xff, 0xfb, 0x90, 0x00]);
  await applySession(staff);

  async function sponsor(showTitle: string, showPremise: string) {
    await applySession(author);
    const { pitch } = (await json(await page.request.post("/api/bff/pitches", { data: { title: showTitle, premise: showPremise } }))) as {
      pitch: { id: string };
    };
    expect((await page.request.patch(`/api/bff/pitches/${pitch.id}`, { data: { premise: showPremise } })).ok()).toBeTruthy();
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
    return (await json(await page.request.post(`/api/bff/staff/pitches/${pitch.id}/sponsor`, { data: { projectManagerUserId: staff.userId } }))) as {
      project: { id: string; slug: string };
    };
  }

  await sponsor(hidden, "This show stays private.");

  const { project } = await sponsor(title, premise);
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
  expect((await page.request.post(`/api/bff/staff/contributions/${campaign.campaign.pledged[0].id}/paid`, { data: { reference: "zeffy-catalog" } })).ok()).toBeTruthy();
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/campaign/confirm-providers`)).ok()).toBeTruthy();
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/campaign/open-demo`)).ok()).toBeTruthy();
  const { act } = (await json(await page.request.post(`/api/bff/lab-projects/${project.id}/acts`, { data: { title: "Act 1" } }))) as { act: { id: string } };
  const { scene } = (await json(await page.request.post(`/api/bff/lab-projects/${project.id}/acts/${act.id}/scenes`, { data: { title: "Opening" } }))) as {
    scene: { id: string };
  };
  const { song } = (await json(await page.request.post(`/api/bff/lab-projects/${project.id}/songs`, { data: { sceneId: scene.id, title: "Verse" } }))) as {
    song: { id: string };
  };
  await upload(page, `/api/bff/lab-projects/${project.id}/demo-slots`, { slot: "book", label: "Book", authorship: "human" }, { name: "book.pdf", mimeType: "application/pdf", buffer: pdf });
  await upload(page, `/api/bff/lab-projects/${project.id}/demo-slots`, { slot: "melody_sheet", songId: song.id, label: "Melody", authorship: "human" }, { name: "melody.pdf", mimeType: "application/pdf", buffer: pdf });
  await upload(page, `/api/bff/lab-projects/${project.id}/demo-slots`, { slot: "demo_audio", songId: song.id, label: "Vocal", authorship: "ai_demo" }, { name: "demo.mp3", mimeType: "audio/mpeg", buffer: audio });
  await upload(page, `/api/bff/lab-projects/${project.id}/demo-slots`, { slot: "backing_track", songId: song.id, label: "Band", authorship: "human" }, { name: "band.mp3", mimeType: "audio/mpeg", buffer: audio });
  await applySession(author);
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/demo-package/accept`)).ok()).toBeTruthy();
  await applySession(staff);
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/demo-package/accept`)).ok()).toBeTruthy();
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/rounds`, { data: { audience: "public", snapshot: false } })).ok()).toBeTruthy();
  expect((await page.request.put(`/api/bff/lab-projects/${project.id}/vetting/rules`, { data: { targetType: "book", minReviews: 1, requireComment: true } })).ok()).toBeTruthy();
  expect(
    (await page.request.put(`/api/bff/lab-projects/${project.id}/vetting/rules`, { data: { targetType: "song", songId: song.id, minReviews: 1, requireComment: true } })).ok(),
  ).toBeTruthy();
  await applySession(rater);
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/reviews`, { data: { targetType: "book", score: 5, body: "The book holds." } })).ok()).toBeTruthy();
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/reviews`, { data: { targetType: "song", songId: song.id, score: 5, body: "The song holds." } })).ok()).toBeTruthy();
  await applySession(author);
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/approvals`, { data: { targetType: "book" } })).ok()).toBeTruthy();
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/approvals`, { data: { targetType: "song", songId: song.id } })).ok()).toBeTruthy();
  await applySession(staff);
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/approvals`, { data: { targetType: "book" } })).ok()).toBeTruthy();
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/approvals`, { data: { targetType: "song", songId: song.id } })).ok()).toBeTruthy();
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/enter-beta-prep`)).ok()).toBeTruthy();
  const beta = `/api/bff/lab-projects/${project.id}/beta-slots`;
  await upload(page, beta, { slot: "beta_book", label: "Book", authorship: "human", humanConfirmed: "true" }, { name: "book.pdf", mimeType: "application/pdf", buffer: pdf });
  await upload(page, beta, { slot: "arrangement", songId: song.id, label: "Arrangement", authorship: "human", humanConfirmed: "true" }, { name: "score.pdf", mimeType: "application/pdf", buffer: pdf });
  await upload(page, beta, { slot: "rehearsal_score", songId: song.id, label: "Rehearsal", authorship: "human", humanConfirmed: "true" }, { name: "rehearsal.pdf", mimeType: "application/pdf", buffer: pdf });
  await upload(page, beta, { slot: "example_track", songId: song.id, label: "Example", authorship: "human", humanConfirmed: "true" }, { name: "example.mp3", mimeType: "audio/mpeg", buffer: audio });
  await upload(page, beta, { slot: "beta_backing_track", songId: song.id, label: "Backing", authorship: "human", humanConfirmed: "true" }, { name: "band.mp3", mimeType: "audio/mpeg", buffer: audio });
  await applySession(author);
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/beta-package/accept`)).ok()).toBeTruthy();
  await applySession(staff);
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/beta-package/accept`)).ok()).toBeTruthy();
  await applySession(author);
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/versions`, { data: { label: "Beta 1" } })).ok()).toBeTruthy();

  await page.goto(`/app/lab-projects/${project.id}/terms`);
  const desk = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Terms" }) });
  await expect(desk.getByLabel("Version")).toBeVisible({ timeout: 45_000 });
  await desk.getByLabel("Kind").selectOption("beta");
  await desk.getByLabel("License price (USD)").fill("25");
  await desk.getByLabel("Restrictions").fill(restrictions);
  await desk.getByLabel("Minimum productions").fill("1");
  await desk.getByLabel("Maximum productions").fill("3");
  await desk.getByRole("button", { name: "Save terms" }).click();
  await expect(desk.getByText("License price $0.00")).toBeVisible({ timeout: 45_000 });
  await expect(desk.getByText("Owner has not confirmed")).toBeVisible();
  await desk.getByRole("button", { name: "Confirm as owner" }).click();
  await expect(desk.getByText("Owner confirmed")).toBeVisible({ timeout: 45_000 });

  await applySession(staff);
  await page.goto(`/app/lab-projects/${project.id}/terms`);
  const manager = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Terms" }) });
  await manager.getByRole("button", { name: "Confirm as project manager" }).click();
  await expect(manager.getByText("Project manager confirmed")).toBeVisible({ timeout: 45_000 });
  await manager.getByLabel("Restrictions").fill(`${restrictions} Revised.`);
  await manager.getByRole("button", { name: "Save terms" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Save terms" }).click();
  await expect(manager.getByText("Latest terms still need the owner.")).toBeVisible({ timeout: 45_000 });
  await expect(manager.getByRole("button", { name: "List publicly" })).toBeDisabled();
  await manager.getByRole("button", { name: "Confirm as project manager" }).click();
  await expect(manager.getByText("Project manager confirmed")).toBeVisible({ timeout: 45_000 });

  await applySession(author);
  await page.goto(`/app/lab-projects/${project.id}/terms`);
  const ownerAgain = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Terms" }) });
  await ownerAgain.getByRole("button", { name: "Confirm as owner" }).click();
  await expect(ownerAgain.getByText("Owner confirmed")).toBeVisible({ timeout: 45_000 });

  await applySession(staff);
  await page.goto(`/app/lab-projects/${project.id}/terms`);
  const listing = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Terms" }) });
  const older = await page.request.post(`/api/bff/lab-projects/${project.id}/versions`, { data: { label: "later" } });
  expect(older.ok()).toBeTruthy();
  await page.reload();
  await expect(listing.getByText("The latest version has no terms.")).toBeVisible({ timeout: 45_000 });
  await expect(listing.getByRole("button", { name: "List publicly" })).toBeDisabled();
  await listing.getByLabel("Kind").selectOption("beta");
  await listing.getByLabel("License price (USD)").fill("25");
  await listing.getByLabel("Restrictions").fill(restrictions);
  await listing.getByLabel("Minimum productions").fill("1");
  await listing.getByLabel("Maximum productions").fill("3");
  await listing.getByRole("button", { name: "Save terms" }).click();
  await expect(listing.getByText("License price $0.00")).toBeVisible({ timeout: 45_000 });
  await listing.getByRole("button", { name: "Confirm as project manager" }).click();
  await expect(listing.getByText("Project manager confirmed")).toBeVisible({ timeout: 45_000 });
  await applySession(author);
  await page.goto(`/app/lab-projects/${project.id}/terms`);
  const latestOwner = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Terms" }) });
  await latestOwner.getByRole("button", { name: "Confirm as owner" }).click();
  await expect(latestOwner.getByText("Owner confirmed")).toBeVisible({ timeout: 45_000 });
  await applySession(staff);
  await page.goto(`/app/lab-projects/${project.id}/terms`);
  const ready = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Terms" }) });
  await ready.getByRole("button", { name: "List publicly" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "List publicly" }).click();
  await expect(ready.getByText("This show is listed publicly.")).toBeVisible({ timeout: 45_000 });

  await page.goto("/catalog");
  const catalog = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Catalog" }) });
  await expect(catalog.getByRole("link", { name: title })).toBeVisible({ timeout: 45_000 });
  await expect(catalog.getByText(hidden)).toHaveCount(0);
  await catalog.getByRole("link", { name: title }).click();
  await expect(page).toHaveURL(new RegExp(`/catalog/${project.slug}$`));
  const show = main(page);
  await expect(show.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(show.getByText(premise, { exact: true })).toBeVisible();
  await expect(show.getByText(restrictions, { exact: true })).toBeVisible();
  await expect(show.getByText("License free", { exact: true })).toBeVisible();
  await expect(show.getByText("Beta", { exact: true })).toBeVisible();
  await expect(show.getByRole("heading", { name: "Accept the terms" })).toBeVisible();
  await expect(show.getByText("The restrictions above are part of that commitment.")).toBeVisible();
  await expect(show.getByRole("button", { name: /license/i })).toHaveCount(0);
  await expect(show.getByRole("link", { name: /request a license/i })).toHaveCount(0);
});
