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

test("the owner records credits, characters, ensembles, and locations, and a voter can read them", async ({ page, request }) => {
  test.setTimeout(240_000);
  const staff = await createSession(request, "staff");
  const author = await createSession(request, "member");
  const voter = await createSession(request, "member");
  let previous: { minRatings: number; minAverage: number } | null = null;
  const title = `Company ${randomBytes(4).toString("hex")}`;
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

    await applySession(page.context(), voter.sessionToken);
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

    await applySession(page.context(), voter.sessionToken);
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
  } finally {
    if (previous) {
      await applySession(page.context(), staff.sessionToken);
      await page.request.put("/api/bff/platform/rating-thresholds", { data: previous });
    }
    await request.delete("/api/e2e/session", { data: { userId: staff.userId } });
    await request.delete("/api/e2e/session", { data: { userId: author.userId } });
    await request.delete("/api/e2e/session", { data: { userId: voter.userId } });
  }
});
