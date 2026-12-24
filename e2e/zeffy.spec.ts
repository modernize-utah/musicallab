import { expect, test, main, type Session } from "./fixtures";

test("a ticket checkout stays unpaid until staff confirm the Zeffy amount", async ({ page, createSession, applySession, seed }) => {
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
  if (!buyer || !outsider) throw new Error("buyer session missing");

  await page.goto(`/app/productions/${licenseId}/people`);
  const people = main(page);
  await people.getByRole("button", { name: "Assign someone" }).click();
  await people.getByLabel("Person").fill(`${buyer.userId}@example.com`);
  await people.getByLabel("Assignment", { exact: true }).selectOption("crew");
  await people.getByRole("button", { name: "Assign", exact: true }).click();
  await expect(people.getByRole("listitem").filter({ hasText: `(${buyer.userId}@example.com) · crew` })).toBeVisible({ timeout: 45_000 });

  await page.goto(`/app/productions/${licenseId}/tickets`);
  const ticketDesk = main(page);
  await ticketDesk.getByRole("button", { name: "Add an offer" }).click();
  await ticketDesk.getByRole("button", { name: "Add offer" }).click();
  await expect(ticketDesk.getByText("Offer saved. Payment goes through Zeffy in the next step.")).toBeVisible({ timeout: 45_000 });
  await ticketDesk.getByRole("tab", { name: "Codes" }).click();
  await ticketDesk.getByRole("button", { name: "Add a referral code" }).click();
  await ticketDesk.getByLabel("Member").selectOption(buyer.userId);
  await ticketDesk.getByRole("textbox", { name: "Referral code" }).fill("harbor");
  await ticketDesk.getByRole("button", { name: "Add referral code" }).click();
  await expect(ticketDesk.getByText("Referral code saved.", { exact: true })).toBeVisible({ timeout: 45_000 });
  await ticketDesk.getByRole("button", { name: "Add a discount code" }).click();
  await ticketDesk.getByRole("textbox", { name: "Discount code" }).fill("ten");
  await ticketDesk.getByRole("button", { name: "Add discount code" }).click();
  await expect(ticketDesk.getByText("Discount code saved.", { exact: true })).toBeVisible({ timeout: 45_000 });

  await applySession(outsider);
  await page.goto(`/productions/${licenseId}/tickets`);
  const sale = main(page);
  await expect(sale.getByRole("option", { name: "Adult" })).toBeAttached({ timeout: 45_000 });
  await sale.getByRole("textbox", { name: "Referral code" }).fill("harbor");
  await sale.getByRole("textbox", { name: "Discount code" }).fill("ten");
  await sale.getByRole("button", { name: "See total" }).click();
  await expect(sale.getByText("Total $18.00.", { exact: true })).toBeVisible({ timeout: 45_000 });
  await sale.getByRole("button", { name: "Place order" }).click();
  await expect(sale.getByText("This order is unpaid.", { exact: true })).toBeVisible({ timeout: 45_000 });
  await sale.getByRole("button", { name: "Pay with Zeffy" }).click();
  await expect(page).toHaveURL(/\/payments\/return\?/, { timeout: 45_000 });
  const returnUrl = page.url();
  const payment = main(page);
  await expect(payment.getByText("This order is unpaid.", { exact: true })).toBeVisible({ timeout: 45_000 });
  await page.route("**/api/bff/payments/config", (route) => route.fulfill({ status: 500, body: JSON.stringify({ error: "Checkout could not be loaded" }) }));
  await page.reload();
  await expect(main(page).getByText("This order is unpaid.", { exact: true })).toBeVisible({ timeout: 45_000 });
  await expect(main(page).getByRole("button", { name: "Try again" })).toBeVisible();
  await page.unroute("**/api/bff/payments/config");
  await main(page).getByRole("button", { name: "Try again" }).click();
  await expect(main(page).getByRole("button", { name: "Pay with Zeffy" })).toBeVisible({ timeout: 45_000 });
  await page.goto(`${returnUrl}&paid=1`);
  await expect(main(page).getByText("This order is unpaid.", { exact: true })).toBeVisible({ timeout: 45_000 });
  const reference = ((await main(page).getByText(/^Reference /).textContent()) ?? "").replace("Reference ", "").trim();

  await applySession(buyer);
  await page.goto(`/app/productions/${licenseId}/tickets`);
  const reconcile = main(page);
  await reconcile.getByRole("tab", { name: "Payments" }).click();
  await reconcile.getByLabel("Zeffy reference").fill(reference);
  await reconcile.getByLabel("Amount (USD)").fill("0.01");
  await reconcile.getByRole("button", { name: "Confirm payment" }).click();
  await expect(reconcile.getByText("The amount does not match", { exact: true })).toBeVisible({ timeout: 45_000 });

  await applySession(outsider);
  await page.goto(returnUrl);
  await expect(main(page).getByText("This order is unpaid.", { exact: true })).toBeVisible({ timeout: 45_000 });

  await applySession(buyer);
  await page.goto(`/app/productions/${licenseId}/tickets`);
  const confirm = main(page);
  await confirm.getByRole("tab", { name: "Payments" }).click();
  await confirm.getByLabel("Zeffy reference").fill(reference);
  await confirm.getByLabel("Amount (USD)").fill("18.00");
  await confirm.getByRole("button", { name: "Confirm payment" }).click();
  await expect(confirm.getByText("Payment confirmed.", { exact: true })).toBeVisible({ timeout: 45_000 });

  await applySession(outsider);
  await page.goto(`${returnUrl}&paid=1`);
  await expect(main(page).getByText("This order is paid.", { exact: true })).toBeVisible({ timeout: 45_000 });
});
