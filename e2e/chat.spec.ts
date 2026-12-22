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
  const second = await createSession("member");
  if (!outsider) throw new Error("outsider session missing");

  await page.goto(`/app/productions/${licenseId}/people`);
  const people = main(page);
  await people.getByRole("button", { name: "Add an invite" }).click();
  await people.getByLabel("Email").fill(`${partner.userId}@example.com`);
  await people.getByLabel("Position").selectOption("crew");
  await people.getByRole("button", { name: "Invite", exact: true }).click();
  const partnerJoin = people.getByRole("link", { name: "Join with this invite" });
  await expect(partnerJoin).toBeVisible({ timeout: 45_000 });
  const partnerPath = await partnerJoin.getAttribute("href");
  await people.getByLabel("Email").fill(`${outsider.userId}@example.com`);
  await people.getByRole("button", { name: "Invite", exact: true }).click();
  const outsiderJoin = people.getByRole("link", { name: "Join with this invite" });
  await expect(outsiderJoin).not.toHaveAttribute("href", partnerPath ?? "", { timeout: 45_000 });
  const outsiderPath = await outsiderJoin.getAttribute("href");
  await people.getByLabel("Email").fill(`${second.userId}@example.com`);
  await people.getByRole("button", { name: "Invite", exact: true }).click();
  const secondJoin = people.getByRole("link", { name: "Join with this invite" });
  await expect(secondJoin).not.toHaveAttribute("href", outsiderPath ?? "", { timeout: 45_000 });
  const secondPath = await secondJoin.getAttribute("href");

  await applySession(partner);
  await page.goto(partnerPath ?? "/");
  await main(page).getByRole("button", { name: "Accept invite" }).click();
  await expect(main(page).getByText("You joined the production.", { exact: true })).toBeVisible({ timeout: 45_000 });
  await page.goto("/app/profile");
  // Controlled checkbox: click, then wait for the optimistic status rather than Playwright's check().
  await main(page).getByLabel("Chat").click();
  await expect(main(page).getByText("Chat is on.", { exact: true })).toBeVisible({ timeout: 45_000 });

  await applySession(second);
  await page.goto(secondPath ?? "/");
  await main(page).getByRole("button", { name: "Accept invite" }).click();
  await expect(main(page).getByText("You joined the production.", { exact: true })).toBeVisible({ timeout: 45_000 });
  await page.goto("/app/profile");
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
  await expect(room.getByText("You have unsaved changes.")).toBeVisible();
  await page.getByRole("navigation", { name: "Production sections" }).getByRole("link", { name: "People" }).click();
  await expect(page.getByRole("alertdialog", { name: "Discard unsaved changes?" })).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Stay" }).click();
  await expect(room.getByLabel("Message", { exact: true })).toHaveValue("Meet at the dock");
  await room.getByRole("button", { name: "Send message" }).click();
  await expect(room.getByText("Meet at the dock", { exact: true })).toBeVisible({ timeout: 45_000 });
  const back = room.getByRole("button", { name: "Back to conversations" });
  if (await back.isVisible()) await back.click();
  await room.getByLabel("Person").selectOption(second.userId);
  await room.getByRole("button", { name: "Open direct message" }).click();
  // On a phone the list hides while a conversation is open, so return to it before checking both.
  await expect(room.getByRole("region", { name: "Conversation" }).getByRole("textbox", { name: "Message" })).toBeVisible({ timeout: 45_000 });
  if (await back.isVisible()) await back.click();
  await expect(room.getByRole("button", { name: `Member (${partner.userId}@example.com)` })).toBeVisible({ timeout: 45_000 });
  await expect(room.getByRole("button", { name: `Member (${second.userId}@example.com)` })).toBeVisible({ timeout: 45_000 });

  await applySession(partner);
  await page.goto(`/app/productions/${licenseId}/chat`);
  const incoming = main(page);
  await incoming.getByRole("button", { name: `Member (${buyer.userId}@example.com)` }).click();
  await expect(incoming.getByText("Meet at the dock", { exact: true })).toBeVisible({ timeout: 45_000 });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(incoming.getByLabel("Message", { exact: true })).toBeVisible();
  await expect(incoming.getByRole("button", { name: "Back to conversations" })).toBeVisible();

  await applySession(outsider);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`/app/productions/${licenseId}/chat`);
  const hidden = main(page);
  await expect(hidden.getByText("Chat is opt-in.")).toBeVisible({ timeout: 45_000 });
  await expect(hidden.getByText("Meet at the dock")).toHaveCount(0);
  await expect(hidden.getByRole("button", { name: `Member (${buyer.userId}@example.com)` })).toHaveCount(0);

  await applySession(buyer);
  await page.route(`**/api/bff/productions/${licenseId}/channels`, (route) =>
    route.fulfill({ status: 500, body: JSON.stringify({ error: "Conversations could not be loaded" }) }),
  );
  await page.goto(`/app/productions/${licenseId}/chat`);
  const failed = main(page);
  await expect(failed.getByText("Conversations could not be loaded")).toBeVisible({ timeout: 45_000 });
  await expect(failed.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(failed.getByText("No conversations yet.")).toHaveCount(0);
});
