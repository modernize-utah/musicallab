import { randomBytes } from "node:crypto";
import { expect, test } from "./fixtures";

test("staff greenlight shows eligible and a rejection shows blocked", async ({ page, createSession, applySession }) => {
  test.setTimeout(180_000);
  const staff = await createSession("staff");
  const author = await createSession("member");
  const rater = await createSession("member");
  const title = `Greenlight ${randomBytes(4).toString("hex")}`;
  await applySession(author);
  const created = await page.request.post("/api/bff/pitches", { data: { title } });
  expect(created.ok()).toBeTruthy();
  const { pitch } = (await created.json()) as { pitch: { id: string } };
  const published = await page.request.post(`/api/bff/pitches/${pitch.id}/publish`);
  expect(published.ok()).toBeTruthy();
  const { pitch: live } = (await published.json()) as { pitch: { slug: string } };

  await applySession(rater);
  const rated = await page.request.put(`/api/bff/pitches/${pitch.id}/rating`, { data: { score: 5 } });
  expect(rated.ok()).toBeTruthy();

  await applySession(staff);
  await page.goto("/app/staff/pitches");
  const row = page.getByRole("listitem").filter({ hasText: title });
  await expect(row.getByText("Blocked", { exact: true })).toBeVisible({ timeout: 30_000 });
  await row.getByRole("link", { name: "Review" }).click();

  const decision = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
  await expect(decision.getByRole("heading", { level: 1, name: title })).toBeVisible({ timeout: 30_000 });
  await expect(decision.getByLabel("Staff score")).toHaveValue("");
  await expect(decision.getByRole("combobox", { name: "Decision" })).toHaveValue("");
  await expect(decision.getByRole("button", { name: "Save decision" })).toBeDisabled();
  await expect(decision.getByText("Decision: Waiting")).toBeVisible();
  await decision.getByLabel("Staff score").fill("4");
  await decision.getByRole("combobox", { name: "Decision" }).selectOption("greenlit");
  await decision.getByRole("checkbox", { name: "Terms of service" }).check();
  await decision.getByLabel("Comment").fill("Ready for sponsorship");
  await decision.getByRole("button", { name: "Save decision" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Save decision" }).click();
  await expect(decision.getByText("Decision: Greenlit")).toBeVisible({ timeout: 20_000 });
  await expect(decision.getByText("Eligible", { exact: true }).first()).toBeVisible();

  await page.context().clearCookies();
  await page.goto(`/pitches/${live.slug}`);
  const publicPage = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
  await expect(publicPage.getByText("1 unique rating", { exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(publicPage.getByText("Decision: Greenlit")).toHaveCount(0);
  await expect(publicPage.getByLabel("Staff score")).toHaveCount(0);

  await applySession(author);
  await page.goto(`/app/pitches/${pitch.id}`);
  const authorView = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: "Edit pitch" }) });
  await expect(authorView.getByText("Eligible", { exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(authorView.getByText("Decision: Greenlit")).toBeVisible();
  await expect(authorView.getByText("Met: staff greenlight")).toBeVisible();
  await expect(authorView.getByText("Met: terms of service")).toBeVisible();
  await expect(authorView.getByLabel("Staff score")).toHaveCount(0);

  await applySession(staff);
  await page.goto(`/app/staff/pitches/${pitch.id}`);
  const rejected = page.getByRole("main").filter({ has: page.getByRole("heading", { level: 1, name: title }) });
  await rejected.getByRole("combobox", { name: "Decision" }).selectOption("rejected");
  await rejected.getByRole("button", { name: "Save decision" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Save decision" }).click();
  await expect(rejected.getByText("Decision: Rejected")).toBeVisible({ timeout: 20_000 });
  await expect(rejected.getByText("Blocked", { exact: true }).first()).toBeVisible();
});
