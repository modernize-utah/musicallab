import { randomBytes } from "node:crypto";
import { expect, json, main, test } from "./fixtures";
import { E2E_THRESHOLDS } from "./thresholds";

test("a member rates a published pitch once, then replaces that score", async ({ page, createSession, applySession }) => {
  test.setTimeout(90_000);
  const { minRatings, minAverage } = E2E_THRESHOLDS;
  const title = `Rated ${randomBytes(4).toString("hex")}`;

  await applySession(await createSession("member"));
  const { pitch } = await json<{ pitch: { id: string } }>(await page.request.post("/api/bff/pitches", { data: { title } }));
  const { pitch: live } = await json<{ pitch: { slug: string } }>(await page.request.post(`/api/bff/pitches/${pitch.id}/publish`));

  await page.goto(`/pitches/${live.slug}`);
  const authorView = main(page);
  await expect(authorView.getByRole("heading", { level: 1, name: title })).toBeVisible({ timeout: 20_000 });
  await expect(authorView.getByText(`Not met: at least ${minRatings} unique rating`, { exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(authorView.getByText(`Not met: average over ${minAverage}`)).toBeVisible();
  await expect(authorView.getByRole("group", { name: "Rate this pitch" })).toHaveCount(0);

  await applySession(await createSession("member"));
  await page.goto(`/pitches/${live.slug}`);
  const raterView = main(page);
  await raterView.getByRole("group", { name: "Rate this pitch" }).getByRole("button", { name: "Rate 5" }).click();
  await expect(raterView.getByText("Average 5.0")).toBeVisible({ timeout: 20_000 });
  await expect(raterView.getByText("1 unique rating", { exact: true })).toBeVisible();

  await raterView.getByRole("group", { name: "Rate this pitch" }).getByRole("button", { name: "Rate 3" }).click();
  await expect(raterView.getByText("Average 3.0")).toBeVisible({ timeout: 20_000 });
  await expect(raterView.getByText("1 unique rating", { exact: true })).toBeVisible();

  await page.context().clearCookies();
  await page.goto(`/pitches/${live.slug}`);
  const visitorView = main(page);
  await expect(visitorView.getByRole("link", { name: "Sign in to rate" })).toBeVisible({ timeout: 20_000 });
  await expect(visitorView.getByText("1 unique rating", { exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(visitorView.getByText("Average 3.0")).toBeVisible();
});
