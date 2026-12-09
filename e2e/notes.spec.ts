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

test("the owner adds a director note and a private logo, and a signed-out request is refused", async ({ page, request }) => {
  test.setTimeout(240_000);
  const staff = await createSession(request, "staff");
  const author = await createSession(request, "member");
  const rater = await createSession(request, "member");
  let previous: { minRatings: number; minAverage: number } | null = null;
  const title = `Notes ${randomBytes(4).toString("hex")}`;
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
  } finally {
    if (previous) {
      await applySession(page.context(), staff.sessionToken);
      await page.request.put("/api/bff/platform/rating-thresholds", { data: previous });
    }
    await request.delete("/api/e2e/session", { data: { userId: staff.userId } });
    await request.delete("/api/e2e/session", { data: { userId: author.userId } });
    await request.delete("/api/e2e/session", { data: { userId: rater.userId } });
  }
});
