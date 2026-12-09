import { randomBytes } from "node:crypto";
import { expect, test, type APIRequestContext, type BrowserContext, type Page } from "@playwright/test";

type Session = { userId: string; sessionToken: string };

async function createSession(request: APIRequestContext, role: "member" | "staff"): Promise<Session> {
  const userId = `user_${randomBytes(8).toString("hex")}`;
  const created = await request.post("/api/e2e/session", { data: { userId, role } });
  expect(created.ok()).toBeTruthy();
  const { sessionToken } = (await created.json()) as { sessionToken: string };
  return { userId, sessionToken };
}

async function applySession(context: BrowserContext, sessionToken: string) {
  const secure = process.env.NODE_ENV === "production";
  await context.clearCookies();
  await context.addCookies([
    {
      name: secure ? "__Secure-authjs.session-token" : "authjs.session-token",
      value: sessionToken,
      url: "http://127.0.0.1:3000",
      httpOnly: true,
      secure,
      sameSite: "Lax",
    },
  ]);
}

async function json(response: Awaited<ReturnType<Page["request"]["get"]>>) {
  expect(response.ok(), await response.text()).toBeTruthy();
  return response.json();
}

async function upload(page: Page, path: string, fields: Record<string, string>, file: { name: string; mimeType: string; buffer: Buffer }) {
  const response = await page.request.post(path, { multipart: { file, ...fields } });
  expect(response.ok(), await response.text()).toBeTruthy();
}

test("staff publish an audition, an applicant sends a video, and staff place two roles", async ({ page, request }) => {
  test.setTimeout(660_000);
  const staff = await createSession(request, "staff");
  const author = await createSession(request, "member");
  const rater = await createSession(request, "member");
  let buyer: Session | null = null;
  let outsider: Session | null = null;
  const extra: Session[] = [];
  let previous: { minRatings: number; minAverage: number } | null = null;
  const title = `Harbor ${randomBytes(4).toString("hex")}`;
  const premise = "A harbor town learns a new song.";
  const restrictions = "Credit the authors. No recording.";
  const pdf = Buffer.from("%PDF-1.1\n%%EOF\n");
  const audio = Buffer.from([0xff, 0xfb, 0x90, 0x00]);
  try {
    await applySession(page.context(), staff.sessionToken);
    previous = (await json(await page.request.get("/api/bff/platform/rating-thresholds"))) as { minRatings: number; minAverage: number };
    expect((await page.request.put("/api/bff/platform/rating-thresholds", { data: { minRatings: 1, minAverage: 4 } })).ok()).toBeTruthy();

    async function sponsor(showTitle: string, showPremise: string) {
      await applySession(page.context(), author.sessionToken);
      const { pitch } = (await json(await page.request.post("/api/bff/pitches", { data: { title: showTitle, premise: showPremise } }))) as {
        pitch: { id: string };
      };
      expect((await page.request.patch(`/api/bff/pitches/${pitch.id}`, { data: { premise: showPremise } })).ok()).toBeTruthy();
      expect((await page.request.post(`/api/bff/pitches/${pitch.id}/publish`)).ok()).toBeTruthy();
      await applySession(page.context(), rater.sessionToken);
      expect((await page.request.put(`/api/bff/pitches/${pitch.id}/rating`, { data: { score: 5 } })).ok()).toBeTruthy();
      await applySession(page.context(), staff.sessionToken);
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
    await applySession(page.context(), rater.sessionToken);
    expect((await page.request.post(`/api/bff/campaigns/${project.slug}/pledges`, { data: { packageId: offer.id } })).ok()).toBeTruthy();
    await applySession(page.context(), staff.sessionToken);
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
    await applySession(page.context(), author.sessionToken);
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/demo-package/accept`)).ok()).toBeTruthy();
    await applySession(page.context(), staff.sessionToken);
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/demo-package/accept`)).ok()).toBeTruthy();
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/rounds`, { data: { audience: "public", snapshot: false } })).ok()).toBeTruthy();
    expect((await page.request.put(`/api/bff/lab-projects/${project.id}/vetting/rules`, { data: { targetType: "book", minReviews: 1, requireComment: true } })).ok()).toBeTruthy();
    expect(
      (await page.request.put(`/api/bff/lab-projects/${project.id}/vetting/rules`, { data: { targetType: "song", songId: song.id, minReviews: 1, requireComment: true } })).ok(),
    ).toBeTruthy();
    await applySession(page.context(), rater.sessionToken);
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/reviews`, { data: { targetType: "book", score: 5, body: "The book holds." } })).ok()).toBeTruthy();
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/reviews`, { data: { targetType: "song", songId: song.id, score: 5, body: "The song holds." } })).ok()).toBeTruthy();
    await applySession(page.context(), author.sessionToken);
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/approvals`, { data: { targetType: "book" } })).ok()).toBeTruthy();
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/approvals`, { data: { targetType: "song", songId: song.id } })).ok()).toBeTruthy();
    await applySession(page.context(), staff.sessionToken);
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/approvals`, { data: { targetType: "book" } })).ok()).toBeTruthy();
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/approvals`, { data: { targetType: "song", songId: song.id } })).ok()).toBeTruthy();
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/vetting/enter-beta-prep`)).ok()).toBeTruthy();
    const beta = `/api/bff/lab-projects/${project.id}/beta-slots`;
    await upload(page, beta, { slot: "beta_book", label: "Book", authorship: "human", humanConfirmed: "true" }, { name: "book.pdf", mimeType: "application/pdf", buffer: pdf });
    await upload(page, beta, { slot: "arrangement", songId: song.id, label: "Arrangement", authorship: "human", humanConfirmed: "true" }, { name: "score.pdf", mimeType: "application/pdf", buffer: pdf });
    await upload(page, beta, { slot: "rehearsal_score", songId: song.id, label: "Rehearsal", authorship: "human", humanConfirmed: "true" }, { name: "rehearsal.pdf", mimeType: "application/pdf", buffer: pdf });
    await upload(page, beta, { slot: "example_track", songId: song.id, label: "Example", authorship: "human", humanConfirmed: "true" }, { name: "example.mp3", mimeType: "audio/mpeg", buffer: audio });
    await upload(page, beta, { slot: "beta_backing_track", songId: song.id, label: "Backing", authorship: "human", humanConfirmed: "true" }, { name: "band.mp3", mimeType: "audio/mpeg", buffer: audio });
    await applySession(page.context(), author.sessionToken);
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/beta-package/accept`)).ok()).toBeTruthy();
    await applySession(page.context(), staff.sessionToken);
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/beta-package/accept`)).ok()).toBeTruthy();
    await applySession(page.context(), author.sessionToken);
    const { character } = (await json(await page.request.post(`/api/bff/lab-projects/${project.id}/characters`, { data: { name: "Marina" } }))) as {
      character: { id: string };
    };
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/characters`, { data: { name: "Theo" } })).ok()).toBeTruthy();
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/acts/${act.id}/scenes`, { data: { title: "Closing" } })).ok()).toBeTruthy();
    expect(
      (
        await page.request.post(`/api/bff/lab-projects/${project.id}/scenes/${scene.id}/contents`, {
          data: { kind: "dialog", body: `Hello [[character:${character.id}]]` },
        })
      ).ok(),
    ).toBeTruthy();
    expect(
      (
        await page.request.put(`/api/bff/lab-projects/${project.id}/scenes/${scene.id}/presence`, {
          data: { characterIds: [character.id], ensembleIds: [], locationIds: [] },
        })
      ).ok(),
    ).toBeTruthy();
    expect(
      (
        await page.request.post(`/api/bff/lab-projects/${project.id}/notes`, {
          data: { targetType: "scene", targetId: scene.id, body: "Keep the harbor quiet." },
        })
      ).ok(),
    ).toBeTruthy();
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/versions`, { data: { label: "Beta 1" } })).ok()).toBeTruthy();

    await page.goto(`/app/lab-projects/${project.id}/terms`);
    const desk = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Terms" }) });
    await expect(desk.getByLabel("Version")).toBeVisible({ timeout: 45_000 });
    await desk.getByLabel("Kind").selectOption("beta");
    await desk.getByLabel("License price in cents").fill("2500");
    await desk.getByLabel("Restrictions").fill(restrictions);
    await desk.getByLabel("Minimum productions").fill("1");
    await desk.getByLabel("Maximum productions").fill("3");
    await desk.getByRole("button", { name: "Save terms" }).click();
    await expect(desk.getByText("License price $0.00")).toBeVisible({ timeout: 45_000 });
    await expect(desk.getByText("Owner has not confirmed")).toBeVisible();
    await desk.getByRole("button", { name: "Confirm as owner" }).click();
    await expect(desk.getByText("Owner confirmed")).toBeVisible({ timeout: 45_000 });

    await applySession(page.context(), staff.sessionToken);
    await page.goto(`/app/lab-projects/${project.id}/terms`);
    const manager = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Terms" }) });
    await manager.getByRole("button", { name: "Confirm as project manager" }).click();
    await expect(manager.getByText("Project manager confirmed")).toBeVisible({ timeout: 45_000 });
    await manager.getByRole("button", { name: "List publicly" }).click();
    await expect(manager.getByText("This show is listed publicly.")).toBeVisible({ timeout: 45_000 });

    buyer = await createSession(request, "member");
    outsider = await createSession(request, "member");
    await applySession(page.context(), buyer.sessionToken);
    await page.goto(`/catalog/${project.slug}`);
    const show = page.locator("#main").first();
    await expect(show.getByText(restrictions, { exact: true })).toBeVisible({ timeout: 45_000 });
    await show.getByLabel("Company name").fill("Harbor High");
    await show.getByRole("button", { name: "Accept terms" }).click();
    await expect(page).toHaveURL(/\/app\/productions\//, { timeout: 45_000 });
    const production = page.locator("#main").first();
    await expect(production.getByRole("link", { name: "Auditions" })).toBeVisible({ timeout: 45_000 });
    const licenseId = new URL(page.url()).pathname.split("/")[3];
    await page.goto(`/app/productions/${licenseId}/auditions/new`);
    const form = page.locator("#main").first();
    await form.getByLabel("Title").fill("Spring auditions");
    await form.getByLabel("Question").fill("Why this show?");
    await form.getByRole("button", { name: "Publish audition" }).click();
    await expect(page).toHaveURL(/\/auditions\/audition_/, { timeout: 45_000 });
    const auditionId = new URL(page.url()).pathname.split("/").pop() ?? "";

    const applicant = await createSession(request, "member");
    extra.push(applicant);
    const invited = await json(
      await page.request.post(`/api/bff/productions/${licenseId}/invites`, {
        data: { email: `${applicant.userId}@example.com`, positions: ["volunteer"] },
      }),
    ) as { invite: { acceptPath?: string } };
    const token = invited.invite.acceptPath?.split("/").pop() ?? "";
    await applySession(page.context(), applicant.sessionToken);
    expect((await page.request.post("/api/bff/productions/invites/accept", { data: { token } })).ok()).toBeTruthy();
    await page.goto("/app/profile");
    const profile = page.locator("#main").first();
    await profile.getByLabel("Birth date").fill("1990-01-01");
    await profile.getByRole("button", { name: "Save profile" }).click();
    await expect(profile.getByText("Saved.", { exact: true })).toBeVisible({ timeout: 45_000 });

    await page.goto(`/app/auditions/${auditionId}/apply`);
    const apply = page.locator("#main").first();
    await apply.getByLabel("Why this show?").fill("I know the harbor.");
    await apply.getByLabel("Video").setInputFiles({ name: "audition.mp4", mimeType: "video/mp4", buffer: Buffer.from("video") });
    await apply.getByRole("button", { name: "Submit application" }).click();
    await expect(apply.getByText("Application submitted.", { exact: true })).toBeVisible({ timeout: 45_000 });

    await applySession(page.context(), buyer.sessionToken);
    await page.goto(`/app/productions/${licenseId}/auditions/${auditionId}`);
    await page.locator("#main").first().getByRole("link", { name: applicant.userId }).click();
    const review = page.locator("#main").first();
    await expect(review.getByText("Vocal range not set", { exact: true })).toBeVisible({ timeout: 45_000 });
    await expect(review.getByRole("link", { name: "Audition video" })).toBeVisible();
    await review.getByLabel("Note").fill("Keep her on the list");
    await review.getByRole("button", { name: "Save note" }).click();
    await expect(review.getByText("Keep her on the list", { exact: true })).toBeVisible({ timeout: 45_000 });

    await page.goto(`/app/productions/${licenseId}/casts`);
    const casts = page.locator("#main").first();
    await casts.getByLabel("Cast name").fill("Opening cast");
    await casts.getByRole("button", { name: "Create cast" }).click();
    await expect(casts.getByRole("heading", { name: "Opening cast" })).toBeVisible({ timeout: 45_000 });
    await casts.getByLabel("Cast list").selectOption({ label: "Opening cast" });
    await casts.getByLabel("Person").fill(applicant.userId);
    await casts.getByLabel("Character").selectOption({ label: "Marina" });
    await casts.getByRole("button", { name: "Place" }).click();
    await expect(casts.getByText(`${applicant.userId} · Marina · principal`, { exact: true })).toBeVisible({ timeout: 45_000 });
    await casts.getByLabel("Cast name").fill("Alternate cast");
    await casts.getByRole("button", { name: "Create cast" }).click();
    await expect(casts.getByRole("heading", { name: "Alternate cast" })).toBeVisible({ timeout: 45_000 });
    await casts.getByLabel("Understudy").check();
    await casts.getByLabel("Cast list").selectOption({ label: "Alternate cast" });
    await casts.getByLabel("Character").selectOption({ label: "Theo" });
    await casts.getByRole("button", { name: "Place" }).click();
    await expect(casts.getByText(`${applicant.userId} · Theo · understudy`, { exact: true })).toBeVisible({ timeout: 45_000 });
  } finally {
    try {
      if (previous) {
        await applySession(page.context(), staff.sessionToken);
        await page.request.put("/api/bff/platform/rating-thresholds", { data: previous });
      }
      await request.delete("/api/e2e/session", { data: { userId: staff.userId } });
      await request.delete("/api/e2e/session", { data: { userId: author.userId } });
      await request.delete("/api/e2e/session", { data: { userId: rater.userId } });
      if (buyer) await request.delete("/api/e2e/session", { data: { userId: buyer.userId } });
      if (outsider) await request.delete("/api/e2e/session", { data: { userId: outsider.userId } });
      for (const session of extra) await request.delete("/api/e2e/session", { data: { userId: session.userId } });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (!message.includes("ECONNREFUSED") && !message.includes("browser has been closed") && !message.includes("Failed to find browser context")) {
        throw error;
      }
    }
  }
});
