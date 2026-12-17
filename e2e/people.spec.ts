import { expect, test, main, type Session } from "./fixtures";

test("a company invites crew, records a vocal range, and casts a minor only after a guardian link", async ({ page, createSession, applySession, seed }) => {
  test.setTimeout(660_000);
  let buyer: Session | null = null;
  const { restrictions, project } = await seed.listedShow();

  buyer = await createSession("member");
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
  const crew = await createSession("member");
  const youth = await createSession("member");

  await page.goto("/app/profile");
  const buyerProfile = main(page);
  await buyerProfile.getByLabel("Birth date").fill("1990-01-01");
  await buyerProfile.getByRole("button", { name: "Save profile" }).click();
  await expect(buyerProfile.getByText("Saved.", { exact: true })).toBeVisible({ timeout: 45_000 });

  await applySession(youth);
  await page.goto("/app/profile");
  const youthProfile = main(page);
  await youthProfile.getByLabel("Birth date").fill("2012-01-01");
  await youthProfile.getByRole("button", { name: "Save profile" }).click();
  await expect(youthProfile.getByText("Saved.", { exact: true })).toBeVisible({ timeout: 45_000 });

  await applySession(buyer);
  await page.goto(`/app/productions/${licenseId}/people`);
  const people = main(page);
  await people.getByLabel("Email").fill(`${crew.userId}@example.com`);
  await people.getByLabel("Position").selectOption("crew");
  await people.getByRole("button", { name: "Invite" }).click();
  const join = people.getByRole("link", { name: "Join with this invite" });
  await expect(join).toBeVisible({ timeout: 45_000 });
  const acceptPath = await join.getAttribute("href");

  await applySession(crew);
  await page.goto(acceptPath ?? "/");
  const invite = main(page);
  await invite.getByRole("button", { name: "Accept invite" }).click();
  await expect(invite.getByText("You joined the production.", { exact: true })).toBeVisible({ timeout: 45_000 });
  await page.goto("/app/profile");
  const crewProfile = main(page);
  await crewProfile.getByLabel("Vocal range").fill("Mezzo");
  await crewProfile.getByRole("button", { name: "Save performer profile" }).click();
  await expect(crewProfile.getByText("Saved vocal range.", { exact: true })).toBeVisible({ timeout: 45_000 });

  await applySession(buyer);
  await page.goto(`/app/productions/${licenseId}/people`);
  const casting = main(page);
  await casting.getByLabel("Person").fill(`${youth.userId}@example.com`);
  await casting.getByLabel("Assignment", { exact: true }).selectOption("cast");
  await casting.getByRole("button", { name: "Assign" }).click();
  await expect(casting.getByText("A guardian is required before this person can join the cast")).toBeVisible({ timeout: 45_000 });
  await casting.getByLabel("Adult").fill(`${buyer.userId}@example.com`);
  await casting.getByLabel("Youth").fill(`${youth.userId}@example.com`);
  await casting.getByRole("button", { name: "Link relationship" }).click();
  await expect(casting.getByText(`guardian: Member (${buyer.userId}@example.com)`)).toBeVisible({ timeout: 45_000 });
  await casting.getByRole("button", { name: "Assign" }).click();
  await expect(casting.getByText(`(${youth.userId}@example.com) · cast`)).toBeVisible({ timeout: 45_000 });
});
