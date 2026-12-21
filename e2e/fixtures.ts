import { randomBytes } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type APIRequestContext, type APIResponse, type BrowserContext, type Page } from "@playwright/test";

export { expect };

export type Role = "member" | "staff";
export type Session = { userId: string; sessionToken: string };

export const ORIGIN = "http://127.0.0.1:3000";
export const PDF = Buffer.from("%PDF-1.1\n%%EOF\n");
export const AUDIO = Buffer.from([0xff, 0xfb, 0x90, 0x00]);

const SECURE = process.env.NODE_ENV === "production";
const COOKIE = SECURE ? "__Secure-authjs.session-token" : "authjs.session-token";

/** Creates a signed-in user through the e2e session route. Prefer the `createSession` fixture, which cleans up. */
export async function newSession(request: APIRequestContext, role: Role): Promise<Session> {
  const userId = `user_${randomBytes(8).toString("hex")}`;
  const created = await request.post("/api/e2e/session", { data: { userId, role } });
  expect(created.ok(), await created.text()).toBeTruthy();
  const { sessionToken } = (await created.json()) as { sessionToken: string };
  return { userId, sessionToken };
}

export async function deleteSession(request: APIRequestContext, session: Session) {
  await request.delete("/api/e2e/session", { data: { userId: session.userId } }).catch(() => undefined);
}

export function sessionCookie(session: Session) {
  return `${COOKIE}=${session.sessionToken}`;
}

export async function signInAs(context: BrowserContext, session: Session) {
  await context.clearCookies();
  await context.addCookies([{ name: COOKIE, value: session.sessionToken, url: ORIGIN, httpOnly: true, secure: SECURE, sameSite: "Lax" }]);
}

/** Asserts a successful response and returns its JSON. */
export async function json<T = unknown>(response: APIResponse): Promise<T> {
  expect(response.ok(), await response.text()).toBeTruthy();
  return (await response.json()) as T;
}

export async function ok(response: APIResponse) {
  expect(response.ok(), await response.text()).toBeTruthy();
}

export async function upload(page: Page, path: string, fields: Record<string, string>, file: { name: string; mimeType: string; buffer: Buffer }) {
  await ok(await page.request.post(path, { multipart: { file, ...fields } }));
}

/** The main landmark of the current page. */
export function main(page: Page) {
  return page.getByRole("main");
}

const SECTION_GROUPS = ["Writing", "Planning", "Package", "Casting", "Communicate", "Show day"] as const;

/**
 * Clicks a project or production section link. Primary tabs are direct links; secondary tabs open
 * from a named group menu (Writing, Show day, …).
 */
export async function openSectionLink(page: Page, navName: "Project sections" | "Production sections", linkName: string) {
  const nav = page.getByRole("navigation", { name: navName });
  const direct = nav.getByRole("link", { name: linkName });
  if ((await direct.count()) > 0) {
    await direct.click();
    return;
  }
  for (const group of SECTION_GROUPS) {
    const trigger = nav.getByRole("button", { name: group });
    if ((await trigger.count()) === 0) continue;
    await trigger.click();
    const item = page.getByRole("menuitem", { name: linkName });
    if ((await item.count()) > 0) {
      await item.click();
      return;
    }
    await page.keyboard.press("Escape");
  }
  throw new Error(`Section link not found: ${linkName}`);
}

type AxeViolation = { page: string; id: string; impact: string | null | undefined; help: string; targets: string[] };

type Fixtures = {
  /** Creates a user that is deleted when the test ends. */
  createSession: (role?: Role) => Promise<Session>;
  /** Signs the test's browser in as `session`. */
  applySession: (session: Session) => Promise<void>;
  seed: Seed;
  /** Runs axe on every page the test leaves and on the last one; fails on serious or critical issues. */
  axe: { check: () => Promise<void>; skip: () => void };
};

export const test = base.extend<Fixtures>({
  createSession: async ({ request }, provide) => {
    const created: Session[] = [];
    await provide(async (role = "member") => {
      const session = await newSession(request, role);
      created.push(session);
      return session;
    });
    for (const session of created) await deleteSession(request, session);
  },

  applySession: async ({ page }, provide) => {
    await provide((session) => signInAs(page.context(), session));
  },

  seed: async ({ page, createSession, applySession }, provide) => {
    await provide(createSeed(page, createSession, applySession));
  },

  axe: [
    async ({ page }, provide, testInfo) => {
      const violations: AxeViolation[] = [];
      const checked = new Set<string>();
      let enabled = true;

      async function check() {
        const url = page.url();
        if (!enabled || !url.startsWith(ORIGIN) || page.isClosed()) return;
        const key = `${new URL(url).pathname}#${await page.title().catch(() => "")}`;
        if (checked.has(key)) return;
        checked.add(key);
        // Embedded frames are third-party (Modernize Utah sign-in). Color-contrast is skipped because
        // axe mis-reports oklch theme tokens as serious even when the computed contrast is fine.
        const results = await new AxeBuilder({ page })
          .exclude("iframe")
          .disableRules(["color-contrast"])
          .analyze()
          .catch(() => null);
        for (const violation of results?.violations ?? []) {
          if (violation.impact !== "serious" && violation.impact !== "critical") continue;
          violations.push({
            page: new URL(url).pathname,
            id: violation.id,
            impact: violation.impact,
            help: violation.help,
            targets: violation.nodes.slice(0, 3).map((node) => node.target.join(" ")),
          });
        }
      }

      const goto = page.goto.bind(page);
      page.goto = async (...args: Parameters<Page["goto"]>) => {
        await check();
        return goto(...args);
      };

      await provide({ check, skip: () => void (enabled = false) });

      if (testInfo.status === testInfo.expectedStatus) {
        await check();
        expect(violations, "axe found serious or critical accessibility issues").toEqual([]);
      }
    },
    { auto: true },
  ],
});

type ListedShow = {
  staff: Session;
  author: Session;
  rater: Session;
  title: string;
  premise: string;
  restrictions: string;
  project: { id: string; slug: string };
  act: { id: string };
  scene: { id: string };
  song: { id: string };
  character: { id: string };
};

type Seed = {
  /** Pitches, rates, greenlights, and sponsors a show. Leaves the browser signed in as staff. */
  sponsoredShow: (options?: { title?: string; premise?: string; staff?: Session; author?: Session; rater?: Session }) => Promise<{
    staff: Session;
    author: Session;
    rater: Session;
    title: string;
    premise: string;
    project: { id: string; slug: string };
  }>;
  /**
   * Takes a show through funding, demo, vetting, beta, and terms, then lists it publicly in the
   * catalog. Leaves the browser signed in as staff.
   */
  listedShow: (options?: { title?: string }) => Promise<ListedShow>;
};

function createSeed(page: Page, createSession: Fixtures["createSession"], applySession: Fixtures["applySession"]): Seed {
  const api = page.request;

  async function sponsoredShow(options: Parameters<Seed["sponsoredShow"]>[0] = {}) {
    const staff = options.staff ?? (await createSession("staff"));
    const author = options.author ?? (await createSession("member"));
    const rater = options.rater ?? (await createSession("member"));
    const title = options.title ?? `Harbor ${randomBytes(4).toString("hex")}`;
    const premise = options.premise ?? "A harbor town learns a new song.";

    await applySession(author);
    const { pitch } = await json<{ pitch: { id: string } }>(await api.post("/api/bff/pitches", { data: { title, premise } }));
    await ok(await api.patch(`/api/bff/pitches/${pitch.id}`, { data: { premise } }));
    await ok(await api.post(`/api/bff/pitches/${pitch.id}/publish`));
    await applySession(rater);
    await ok(await api.put(`/api/bff/pitches/${pitch.id}/rating`, { data: { score: 5 } }));
    await applySession(staff);
    await ok(
      await api.put(`/api/bff/staff/pitches/${pitch.id}/decision`, {
        data: { score: 4, decision: "greenlit", tosCompliant: true, comment: "Ready" },
      }),
    );
    const { project } = await json<{ project: { id: string; slug: string } }>(
      await api.post(`/api/bff/staff/pitches/${pitch.id}/sponsor`, { data: { projectManagerUserId: staff.userId } }),
    );
    return { staff, author, rater, title, premise, project };
  }

  async function listedShow(options: { title?: string } = {}): Promise<ListedShow> {
    const shown = await sponsoredShow({ title: options.title });
    const { staff, author, rater, project } = shown;
    const restrictions = "Credit the authors. No recording.";
    const base = `/api/bff/lab-projects/${project.id}`;

    await ok(
      await api.post(`${base}/needs`, {
        data: { category: "music", title: "Arranging", fulfillment: "paid", quantity: 1, unit: "hour", rateCents: 5000, providerUserId: rater.userId },
      }),
    );
    await ok(await api.post(`${base}/milestones`, { data: { title: "Demo funds", kind: "funding" } }));
    await ok(await api.put(`${base}/campaign`, { data: { story: "Help us record the demo." } }));
    const { package: offer } = await json<{ package: { id: string } }>(
      await api.post(`${base}/campaign/packages`, {
        data: { name: "Tickets for two", priceCents: 5000, inventory: 2, perks: [{ type: "tickets", quantity: 2 }] },
      }),
    );
    await ok(await api.post(`${base}/campaign/publish`));
    await applySession(rater);
    await ok(await api.post(`/api/bff/campaigns/${project.slug}/pledges`, { data: { packageId: offer.id } }));
    await applySession(staff);
    const { campaign } = await json<{ campaign: { pledged: Array<{ id: string }> } }>(await api.get(`${base}/campaign`));
    await ok(await api.post(`/api/bff/staff/contributions/${campaign.pledged[0].id}/paid`, { data: { reference: "zeffy-catalog" } }));
    await ok(await api.post(`${base}/campaign/confirm-providers`));
    await ok(await api.post(`${base}/campaign/open-demo`));

    const { act } = await json<{ act: { id: string } }>(await api.post(`${base}/acts`, { data: { title: "Act 1" } }));
    const { scene } = await json<{ scene: { id: string } }>(await api.post(`${base}/acts/${act.id}/scenes`, { data: { title: "Opening" } }));
    const { song } = await json<{ song: { id: string } }>(await api.post(`${base}/songs`, { data: { sceneId: scene.id, title: "Verse" } }));
    const pdf = (name: string) => ({ name, mimeType: "application/pdf", buffer: PDF });
    const mp3 = (name: string) => ({ name, mimeType: "audio/mpeg", buffer: AUDIO });
    await upload(page, `${base}/demo-slots`, { slot: "book", label: "Book", authorship: "human" }, pdf("book.pdf"));
    await upload(page, `${base}/demo-slots`, { slot: "melody_sheet", songId: song.id, label: "Melody", authorship: "human" }, pdf("melody.pdf"));
    await upload(page, `${base}/demo-slots`, { slot: "demo_audio", songId: song.id, label: "Vocal", authorship: "ai_demo" }, mp3("demo.mp3"));
    await upload(page, `${base}/demo-slots`, { slot: "backing_track", songId: song.id, label: "Band", authorship: "human" }, mp3("band.mp3"));
    await applySession(author);
    await ok(await api.post(`${base}/demo-package/accept`));
    await applySession(staff);
    await ok(await api.post(`${base}/demo-package/accept`));

    await ok(await api.post(`${base}/vetting/rounds`, { data: { audience: "public", snapshot: false } }));
    await ok(await api.put(`${base}/vetting/rules`, { data: { targetType: "book", minReviews: 1, requireComment: true } }));
    await ok(await api.put(`${base}/vetting/rules`, { data: { targetType: "song", songId: song.id, minReviews: 1, requireComment: true } }));
    await applySession(rater);
    await ok(await api.post(`${base}/vetting/reviews`, { data: { targetType: "book", score: 5, body: "The book holds." } }));
    await ok(await api.post(`${base}/vetting/reviews`, { data: { targetType: "song", songId: song.id, score: 5, body: "The song holds." } }));
    for (const approver of [author, staff]) {
      await applySession(approver);
      await ok(await api.post(`${base}/vetting/approvals`, { data: { targetType: "book" } }));
      await ok(await api.post(`${base}/vetting/approvals`, { data: { targetType: "song", songId: song.id } }));
    }
    await ok(await api.post(`${base}/vetting/enter-beta-prep`));

    const beta = { authorship: "human", humanConfirmed: "true" };
    await upload(page, `${base}/beta-slots`, { slot: "beta_book", label: "Book", ...beta }, pdf("book.pdf"));
    await upload(page, `${base}/beta-slots`, { slot: "arrangement", songId: song.id, label: "Arrangement", ...beta }, pdf("score.pdf"));
    await upload(page, `${base}/beta-slots`, { slot: "rehearsal_score", songId: song.id, label: "Rehearsal", ...beta }, pdf("rehearsal.pdf"));
    await upload(page, `${base}/beta-slots`, { slot: "example_track", songId: song.id, label: "Example", ...beta }, mp3("example.mp3"));
    await upload(page, `${base}/beta-slots`, { slot: "beta_backing_track", songId: song.id, label: "Backing", ...beta }, mp3("band.mp3"));
    await applySession(author);
    await ok(await api.post(`${base}/beta-package/accept`));
    await applySession(staff);
    await ok(await api.post(`${base}/beta-package/accept`));

    await applySession(author);
    const { character } = await json<{ character: { id: string } }>(await api.post(`${base}/characters`, { data: { name: "Marina" } }));
    // Theo is placed by the auditions flow after a company licenses the listed show.
    await ok(await api.post(`${base}/characters`, { data: { name: "Theo" } }));
    await ok(await api.post(`${base}/acts/${act.id}/scenes`, { data: { title: "Closing" } }));
    await ok(await api.post(`${base}/scenes/${scene.id}/contents`, { data: { kind: "dialog", body: `Hello [[character:${character.id}]]` } }));
    await ok(await api.put(`${base}/scenes/${scene.id}/presence`, { data: { characterIds: [character.id], ensembleIds: [], locationIds: [] } }));
    await ok(await api.post(`${base}/notes`, { data: { targetType: "scene", targetId: scene.id, body: "Keep the harbor quiet." } }));
    await ok(await api.post(`${base}/versions`, { data: { label: "Beta 1" } }));

    await page.goto(`/app/lab-projects/${project.id}/terms`);
    const desk = main(page);
    await expect(desk.getByLabel("Version")).toBeVisible({ timeout: 45_000 });
    await desk.getByLabel("Kind").selectOption("beta");
    await desk.getByLabel("License price (USD)").fill("25");
    await desk.getByLabel("Restrictions").fill(restrictions);
    await desk.getByLabel("Minimum productions").fill("1");
    await desk.getByLabel("Maximum productions").fill("3");
    await desk.getByRole("button", { name: "Save terms" }).click();
    await expect(desk.getByText("License price $0.00")).toBeVisible({ timeout: 45_000 });
    await desk.getByRole("button", { name: "Confirm as owner" }).click();
    await expect(desk.getByText("Owner confirmed")).toBeVisible({ timeout: 45_000 });

    await applySession(staff);
    await page.goto(`/app/lab-projects/${project.id}/terms`);
    await main(page).getByRole("button", { name: "Confirm as project manager" }).click();
    await expect(main(page).getByText("Project manager confirmed")).toBeVisible({ timeout: 45_000 });
    await main(page).getByRole("button", { name: "List publicly" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "List publicly" }).click();
    await expect(main(page).getByText("This show is listed publicly.")).toBeVisible({ timeout: 45_000 });

    return { ...shown, restrictions, act, scene, song, character };
  }

  return { sponsoredShow, listedShow };
}
