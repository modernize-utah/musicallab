import { expect, test, main, type Session } from "./fixtures";

test("a buyer reserves two seats, assigns one, and the door checks in the group", async ({ page, createSession, applySession, seed }) => {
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

  await page.goto(`/app/productions/${licenseId}/tickets`);
  const tickets = main(page);
  await tickets.getByRole("tab", { name: "Seating" }).click();
  await tickets.getByLabel("Seat labels").fill("A1\nA2");
  await tickets.getByRole("button", { name: "Save seats" }).click();
  await expect(tickets.getByText(/Seats saved\. Chart /)).toBeVisible({ timeout: 45_000 });
  await tickets.getByRole("tab", { name: "Offers" }).click();
  await tickets.getByRole("button", { name: "Add offer" }).click();
  await expect(tickets.getByText("Offer saved. Payment goes through Zeffy in the next step.")).toBeVisible({ timeout: 45_000 });

  await page.goto(`/app/productions/${licenseId}/buy`);
  const sale = main(page);
  await expect(sale.getByRole("checkbox", { name: "A1" })).toBeEnabled({ timeout: 45_000 });
  await sale.getByRole("checkbox", { name: "A1" }).check();
  await sale.getByRole("checkbox", { name: "A2" }).check();
  await sale.getByRole("button", { name: "Buy seats" }).click();
  await expect(sale.getByText(/Group token /)).toBeVisible({ timeout: 45_000 });
  const groupToken = ((await sale.getByText(/Group token /).textContent()) ?? "").replace("Group token ", "").trim();
  await sale.getByLabel("Assignee").fill("Ada");
  await sale.getByRole("button", { name: "Assign seat" }).click();
  await expect(sale.getByText("Assigned Ada")).toBeVisible({ timeout: 45_000 });
  const orderId = ((await sale.getByText(/^Order /).textContent()) ?? "").replace("Order ", "").trim();
  const paid = await page.request.post(`/api/bff/orders/${orderId}/paid`, { data: { reference: "zeffy_1" } });
  expect(paid.ok(), await paid.text()).toBeTruthy();

  await page.goto(`/app/productions/${licenseId}/door`);
  const door = main(page);
  await door.getByLabel("Token").fill(groupToken);
  await door.getByLabel("Mode").selectOption("group");
  await door.getByRole("button", { name: "Check in" }).click();
  await expect(door.getByRole("listitem").filter({ hasText: "checked in" })).toHaveCount(2, { timeout: 45_000 });
});
