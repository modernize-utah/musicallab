import { expect, test, main, type Session } from "./fixtures";

test("two adults opt in and exchange a direct message a third member cannot see", async ({ page, createSession, applySession, seed }) => {
  test.setTimeout(660_000);
  let buyer: Session | null = null;
  let outsider: Session | null = null;
  const { restrictions, project } = await seed.listedShow();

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
  const partner = await createSession("member");
  if (!outsider) throw new Error("outsider session missing");

  await page.goto(`/app/productions/${licenseId}/people`);
  const people = main(page);
  await people.getByLabel("Email").fill(`${partner.userId}@example.com`);
  await people.getByLabel("Position").selectOption("crew");
  await people.getByRole("button", { name: "Invite" }).click();
  const partnerJoin = people.getByRole("link", { name: "Join with this invite" });
  await expect(partnerJoin).toBeVisible({ timeout: 45_000 });
  const partnerPath = await partnerJoin.getAttribute("href");
  await people.getByLabel("Email").fill(`${outsider.userId}@example.com`);
  await people.getByRole("button", { name: "Invite" }).click();
  const outsiderJoin = people.getByRole("link", { name: "Join with this invite" });
  await expect(outsiderJoin).not.toHaveAttribute("href", partnerPath ?? "", { timeout: 45_000 });
  const outsiderPath = await outsiderJoin.getAttribute("href");

  await applySession(partner);
  await page.goto(partnerPath ?? "/");
  await main(page).getByRole("button", { name: "Accept invite" }).click();
  await expect(main(page).getByText("You joined the production.", { exact: true })).toBeVisible({ timeout: 45_000 });
  await page.goto("/app/profile");
  // Controlled checkbox: click, then wait for the optimistic status rather than Playwright's check().
  await main(page).getByLabel("Chat").click();
  await expect(main(page).getByText("Chat is on.", { exact: true })).toBeVisible({ timeout: 45_000 });

  await applySession(outsider);
  await page.goto(outsiderPath ?? "/");
  await main(page).getByRole("button", { name: "Accept invite" }).click();
  await expect(main(page).getByText("You joined the production.", { exact: true })).toBeVisible({ timeout: 45_000 });

  await applySession(buyer);
  await page.goto("/app/profile");
  await main(page).getByLabel("Chat").click();
  await expect(main(page).getByText("Chat is on.", { exact: true })).toBeVisible({ timeout: 45_000 });
  await page.goto(`/app/productions/${licenseId}/chat`);
  const room = main(page);
  await room.getByLabel("Person").selectOption(partner.userId);
  await room.getByRole("button", { name: "Open direct message" }).click();
  await room.getByLabel("Message", { exact: true }).fill("Meet at the dock");
  await room.getByRole("button", { name: "Send message" }).click();
  await expect(room.getByText("Meet at the dock", { exact: true })).toBeVisible({ timeout: 45_000 });

  await applySession(partner);
  await page.goto(`/app/productions/${licenseId}/chat`);
  const incoming = main(page);
  await incoming.getByRole("button", { name: "Direct message", exact: true }).click();
  await expect(incoming.getByText("Meet at the dock", { exact: true })).toBeVisible({ timeout: 45_000 });

  await applySession(outsider);
  await page.goto(`/app/productions/${licenseId}/chat`);
  const hidden = main(page);
  await expect(hidden.getByText("Chat is opt-in.")).toBeVisible({ timeout: 45_000 });
  await expect(hidden.getByText("Meet at the dock")).toHaveCount(0);
  await expect(hidden.getByRole("button", { name: "Direct message", exact: true })).toHaveCount(0);
});
