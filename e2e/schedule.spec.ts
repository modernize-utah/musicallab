import { randomBytes } from "node:crypto";
import { expect, test, json, main, upload, type Session } from "./fixtures";

test("a company adds a rehearsal and opening night, downloads the PDF, and opens the calendar feed", async ({ page, createSession, applySession }) => {
  test.setTimeout(660_000);
  const staff = await createSession("staff");
  const author = await createSession("member");
  const rater = await createSession("member");
  let buyer: Session | null = null;
  let outsider: Session | null = null;
  const title = `Harbor ${randomBytes(4).toString("hex")}`;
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
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/characters`, { data: { name: "Marina" } })).ok()).toBeTruthy();
  expect((await page.request.post(`/api/bff/lab-projects/${project.id}/versions`, { data: { label: "Beta 1" } })).ok()).toBeTruthy();

  await page.goto(`/app/lab-projects/${project.id}/terms`);
  const desk = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Terms" }) });
  await expect(desk.getByLabel("Version")).toBeVisible({ timeout: 45_000 });
  await desk.getByLabel("Kind").selectOption("beta");
  await desk.getByLabel("License price (USD)").fill("25");
  await desk.getByLabel("Restrictions").fill(restrictions);
  await expect(desk.getByText("You have unsaved changes.")).toBeVisible();
  await page.getByRole("navigation", { name: "Project sections" }).getByRole("link", { name: "Overview" }).click();
  await expect(page.getByRole("alertdialog", { name: "Discard unsaved changes?" })).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Stay" }).click();
  await expect(desk.getByLabel("Restrictions")).toHaveValue(restrictions);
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
  await manager.getByRole("button", { name: "List publicly" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "List publicly" }).click();
  await expect(manager.getByText("This show is listed publicly.")).toBeVisible({ timeout: 45_000 });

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
  await expect(production.getByText("Marina", { exact: true })).toBeVisible({ timeout: 45_000 });
  await expect(production.getByRole("textbox")).toHaveCount(0);
  const licenseId = new URL(page.url()).pathname.split("/").pop();
  await page.goto(`/app/productions/${licenseId}/schedule`);
  const schedule = main(page);
  await schedule.getByRole("button", { name: "Add an event" }).click();
  await schedule.getByLabel("Title").fill("Harbor rehearsal");
  await expect(schedule.getByText("You have unsaved changes.")).toBeVisible();
  await page.getByRole("navigation", { name: "Production sections" }).getByRole("link", { name: "People" }).click();
  await expect(page.getByRole("alertdialog", { name: "Discard unsaved changes?" })).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Stay" }).click();
  await expect(schedule.getByLabel("Title")).toHaveValue("Harbor rehearsal");
  await schedule.getByLabel("Starts").fill("2027-05-02T17:00");
  await schedule.getByLabel("Kind").selectOption("rehearsal");
  await schedule.getByRole("button", { name: "Add event" }).click();
  await expect(schedule.getByText("Harbor rehearsal", { exact: true })).toBeVisible({ timeout: 45_000 });
  await schedule.getByLabel("Title").fill("Opening night");
  await schedule.getByLabel("Kind").selectOption("opening");
  await schedule.getByRole("button", { name: "Add event" }).click();
  await expect(schedule.getByText("Opening night", { exact: true })).toBeVisible({ timeout: 45_000 });
  const schedulePdf = await page.request.get(`/api/bff/productions/${licenseId}/schedule.pdf`);
  expect(schedulePdf.ok(), await schedulePdf.text()).toBeTruthy();
  expect(schedulePdf.headers()["content-type"]).toContain("application/pdf");
  await schedule.getByRole("button", { name: "Rotate calendar link" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Rotate", exact: true }).click();
  await expect(schedule.getByText(/Subscribe:/)).toBeVisible({ timeout: 45_000 });
  const feed = (await schedule.getByText(/Subscribe:/).textContent()) ?? "";
  const feedPath = feed.replace("Subscribe:", "").trim();
  const ical = await page.request.get(feedPath);
  expect(ical.ok(), await ical.text()).toBeTruthy();
  const calendar = await ical.text();
  expect(calendar).toContain("Harbor rehearsal");
  expect(calendar).toContain("Opening night");
  const member = await createSession("member");
  const invited = (await json(
    await page.request.post(`/api/bff/productions/${licenseId}/invites`, {
      data: { email: `${member.userId}@example.com`, positions: ["crew"] },
    }),
  )) as { invite: { acceptPath?: string } };
  const token = invited.invite.acceptPath?.split("/").pop() ?? "";
  await applySession(member);
  expect((await page.request.post("/api/bff/productions/invites/accept", { data: { token } })).ok()).toBeTruthy();
  await page.goto(`/app/productions/${licenseId}/schedule`);
  const memberSchedule = main(page);
  await expect(memberSchedule.getByText("No member calendar feed is listed here. An editor can rotate a link and share it.")).toBeVisible({
    timeout: 45_000,
  });
  await expect(memberSchedule.getByRole("button", { name: "Add an event" })).toHaveCount(0);
  await applySession(buyer);
  await page.goto(`/app/productions/${licenseId}/schedule`);
  const editor = main(page);
  await editor.getByRole("button", { name: "Edit Harbor rehearsal" }).click();
  await editor.getByLabel("Title for Harbor rehearsal").fill("Harbor call");
  await editor.getByRole("button", { name: "Save Harbor rehearsal" }).click();
  await expect(editor.getByText("Harbor call", { exact: true })).toBeVisible({ timeout: 45_000 });
  await applySession(member);
  await page.goto(`/app/productions/${licenseId}/schedule`);
  await expect(main(page).getByText("Harbor call", { exact: true })).toBeVisible({ timeout: 45_000 });
  const updatedFeed = await page.request.get(feedPath);
  expect(updatedFeed.ok(), await updatedFeed.text()).toBeTruthy();
  expect(await updatedFeed.text()).toContain("Harbor call");
  await applySession(outsider);
  const denied = await page.request.get(`/api/bff/productions/${licenseId}/script`);
  expect(denied.status()).toBe(404);
});
