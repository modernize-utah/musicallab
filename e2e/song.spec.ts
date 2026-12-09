import { randomBytes } from "node:crypto";
import { expect, test, type APIRequestContext, type BrowserContext } from "@playwright/test";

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

test("the owner adds a song with two singers, links a lyric, and a voter cannot create one", async ({ page, request }) => {
  test.setTimeout(240_000);
  const staff = await createSession(request, "staff");
  const author = await createSession(request, "member");
  const rater = await createSession(request, "member");
  const voter = await createSession(request, "member");
  let previous: { minRatings: number; minAverage: number } | null = null;
  const title = `Songs ${randomBytes(4).toString("hex")}`;
  try {
    await applySession(page.context(), staff.sessionToken);
    const current = await page.request.get("/api/bff/platform/rating-thresholds");
    expect(current.ok()).toBeTruthy();
    previous = (await current.json()) as { minRatings: number; minAverage: number };
    expect((await page.request.put("/api/bff/platform/rating-thresholds", { data: { minRatings: 1, minAverage: 4 } })).ok()).toBeTruthy();

    await applySession(page.context(), author.sessionToken);
    const created = await page.request.post("/api/bff/pitches", { data: { title } });
    expect(created.ok()).toBeTruthy();
    const { pitch } = (await created.json()) as { pitch: { id: string } };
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
    const sponsored = await page.request.post(`/api/bff/staff/pitches/${pitch.id}/sponsor`, {
      data: { projectManagerUserId: staff.userId },
    });
    expect(sponsored.ok()).toBeTruthy();
    const { project } = (await sponsored.json()) as { project: { id: string } };

    await applySession(page.context(), author.sessionToken);
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/characters`, { data: { name: "Ada" } })).ok()).toBeTruthy();
    expect((await page.request.post(`/api/bff/lab-projects/${project.id}/characters`, { data: { name: "Bea" } })).ok()).toBeTruthy();
    const act = await page.request.post(`/api/bff/lab-projects/${project.id}/acts`, { data: { title: "Act I" } });
    expect(act.ok()).toBeTruthy();
    const { act: createdAct } = (await act.json()) as { act: { id: string } };
    const scene = await page.request.post(`/api/bff/lab-projects/${project.id}/acts/${createdAct.id}/scenes`, { data: { title: "Opening" } });
    expect(scene.ok()).toBeTruthy();
    const { scene: createdScene } = (await scene.json()) as { scene: { id: string } };
    expect(
      (await page.request.post(`/api/bff/lab-projects/${project.id}/scenes/${createdScene.id}/contents`, { data: { kind: "song", body: "la la" } })).ok(),
    ).toBeTruthy();

    await page.goto(`/app/lab-projects/${project.id}/script`);
    const script = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Working script" }) });
    await expect(script.getByLabel("Song title")).toBeVisible({ timeout: 30_000 });
    await script.getByLabel("Song title").fill("Harbor Song");
    const singers = script.getByRole("group", { name: "Who sings" });
    await singers.getByRole("checkbox", { name: "Ada" }).check();
    await singers.getByRole("checkbox", { name: "Bea" }).check();
    await script.getByRole("button", { name: "Add song", exact: true }).click();
    await expect(script.getByText(/Harbor Song · (Ada, Bea|Bea, Ada)/)).toBeVisible({ timeout: 30_000 });

    await script.getByLabel("Song for this lyric").selectOption({ label: "Harbor Song" });
    await script.getByRole("button", { name: "Link song" }).click();
    await expect
      .poll(async () => {
        const response = await page.request.get(`/api/bff/lab-projects/${project.id}/scenes/${createdScene.id}/contents`);
        const body = (await response.json()) as { contents?: Array<{ songId: string | null }> };
        return body.contents?.[0]?.songId ?? "";
      }, { timeout: 30_000 })
      .not.toBe("");

    await page.goto(`/app/lab-projects/${project.id}/songs`);
    const list = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Songs" }) });
    await expect(list.getByText("Harbor Song")).toBeVisible({ timeout: 30_000 });
    await expect(list.getByText("Opening")).toBeVisible();
    await expect(list.getByText(/Ada, Bea|Bea, Ada/)).toBeVisible();

    const invited = await page.request.post(`/api/bff/lab-projects/${project.id}/invites`, {
      data: { email: `${voter.userId}@example.com`, role: "voter" },
    });
    expect(invited.ok()).toBeTruthy();
    const { invite } = (await invited.json()) as { invite: { path: string } };
    const token = invite.path.split("/").pop() ?? "";
    await applySession(page.context(), voter.sessionToken);
    expect((await page.request.post("/api/bff/lab-projects/invites/accept", { data: { token } })).ok()).toBeTruthy();
    await page.goto(`/app/lab-projects/${project.id}/script`);
    const reader = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Working script" }) });
    await expect(reader.getByText("la la")).toBeVisible({ timeout: 30_000 });
    await expect(reader.getByRole("button", { name: "Add song", exact: true })).toHaveCount(0);
  } finally {
    if (previous) {
      await applySession(page.context(), staff.sessionToken);
      await page.request.put("/api/bff/platform/rating-thresholds", { data: previous });
    }
    await request.delete("/api/e2e/session", { data: { userId: staff.userId } });
    await request.delete("/api/e2e/session", { data: { userId: author.userId } });
    await request.delete("/api/e2e/session", { data: { userId: rater.userId } });
    await request.delete("/api/e2e/session", { data: { userId: voter.userId } });
  }
});
