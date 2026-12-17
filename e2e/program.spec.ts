import { expect, test, main, type Session } from "./fixtures";

test("a live program shows the sponsor and the actor, and the export names the character", async ({ page, createSession, applySession, seed }) => {
  test.setTimeout(660_000);
  let buyer: Session | null = null;
  let outsider: Session | null = null;
  const { title, restrictions, project } = await seed.listedShow();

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
  await expect(production.getByRole("link", { name: "People" })).toBeVisible({ timeout: 45_000 });
  const licenseId = new URL(page.url()).pathname.split("/")[3];
  if (!buyer || !outsider) throw new Error("buyer session missing");

  await page.goto("/app/profile");
  const profile = main(page);
  await profile.getByLabel("Name").fill("Ada Harbor");
  await profile.getByLabel("Birth date").fill("1990-04-02");
  await profile.getByRole("button", { name: "Save profile" }).click();
  await expect(profile.getByText("Saved.", { exact: true })).toBeVisible({ timeout: 45_000 });

  await page.goto(`/app/productions/${licenseId}/casts`);
  const casts = main(page);
  await casts.getByLabel("Cast name").fill("Opening cast");
  await casts.getByRole("button", { name: "Create cast" }).click();
  await expect(casts.getByRole("heading", { name: "Opening cast" })).toBeVisible({ timeout: 45_000 });
  await casts.getByLabel("Cast list").selectOption({ label: "Opening cast" });
  await casts.getByLabel("Person").fill(`${buyer.userId}@example.com`);
  await casts.getByLabel("Character", { exact: true }).selectOption({ label: "Marina" });
  await casts.getByRole("button", { name: "Place" }).click();
  await expect(casts.getByRole("listitem").filter({ hasText: "Marina" })).toBeVisible({ timeout: 45_000 });

  await page.goto(`/app/productions/${licenseId}/program`);
  const programDesk = main(page);
  await programDesk.getByLabel("Sponsor name").fill("Harbor Bank");
  await programDesk.getByLabel("Level").fill("Gold");
  await programDesk.getByRole("button", { name: "Add sponsor" }).click();
  await expect(programDesk.getByText("Sponsor saved.", { exact: true })).toBeVisible({ timeout: 45_000 });
  await programDesk.getByLabel("Font").selectOption("sans");
  await programDesk.getByRole("button", { name: "Save program" }).click();
  await expect(programDesk.getByText("Program saved.", { exact: true })).toBeVisible({ timeout: 45_000 });
  const csv = await page.request.get(`/api/bff/productions/${licenseId}/program-data?format=csv`);
  const body = await csv.text();
  expect(csv.ok(), body).toBeTruthy();
  expect(body).toContain("Marina");
  expect(body).not.toContain("@example.com");

  await programDesk.getByRole("link", { name: "Public program" }).click();
  await expect(page).toHaveURL(/\/programs\//, { timeout: 45_000 });
  const printed = main(page);
  await expect(printed.getByText("Ada Harbor")).toBeVisible({ timeout: 45_000 });
  await expect(printed.getByText("Harbor Bank")).toBeVisible();
  await expect(printed).toHaveAttribute("data-font", "sans");
  const titleBox = await printed.getByRole("heading", { name: title, exact: true }).boundingBox();
  const castBox = await printed.getByRole("heading", { name: "Cast", exact: true }).boundingBox();
  const sponsorBox = await printed.getByRole("heading", { name: "Sponsors" }).boundingBox();
  expect(titleBox && castBox && sponsorBox && titleBox.y < castBox.y && castBox.y < sponsorBox.y).toBeTruthy();
});
