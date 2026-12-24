import { expect, test, main, type Session } from "./fixtures";

test("a referral sale shows the member at the top of the leaderboard after it is marked paid", async ({ page, createSession, applySession, seed }) => {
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
  await expect(ticketDesk.getByText(/Limit 10/)).toBeVisible();
  await expect(ticketDesk.getByText(/Remaining 10/)).toBeVisible();
  await expect(ticketDesk.getByText(/Held 0/)).toBeVisible();
  await expect(ticketDesk.getByText(/Sold 0/)).toBeVisible();
  await ticketDesk.getByRole("tab", { name: "Codes" }).click();
  await ticketDesk.getByRole("button", { name: "Add a referral code" }).click();
  await ticketDesk.getByLabel("Member").selectOption(buyer.userId);
  await ticketDesk.getByRole("textbox", { name: "Referral code" }).fill("harbor");
  await expect(ticketDesk.getByText("You have unsaved changes.")).toBeVisible();
  await page.getByRole("navigation", { name: "Production sections" }).getByRole("link", { name: "People" }).click();
  await expect(page.getByRole("alertdialog", { name: "Discard unsaved changes?" })).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Stay" }).click();
  await expect(ticketDesk.getByRole("textbox", { name: "Referral code" })).toHaveValue("harbor");
  await ticketDesk.getByRole("tab", { name: "Payments" }).click();
  await expect(page.getByRole("alertdialog", { name: "Discard unsaved changes?" })).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Stay" }).click();
  await expect(ticketDesk.getByRole("tab", { name: "Codes" })).toHaveAttribute("aria-selected", "true");
  await expect(ticketDesk.getByRole("textbox", { name: "Referral code" })).toHaveValue("harbor");
  await ticketDesk.getByRole("button", { name: "Add referral code" }).click();
  await expect(ticketDesk.getByText("Referral code saved.", { exact: true })).toBeVisible({ timeout: 45_000 });
  await ticketDesk.getByRole("textbox", { name: "Referral code" }).fill("harbor");
  await ticketDesk.getByRole("button", { name: "Add referral code" }).click();
  await expect(ticketDesk.getByText("That code is already in use")).toBeVisible({ timeout: 45_000 });
  await expect(ticketDesk.getByRole("textbox", { name: "Referral code" })).toHaveAttribute("aria-invalid", "true");
  await ticketDesk.getByRole("button", { name: "Add a discount code" }).click();
  await ticketDesk.getByRole("textbox", { name: "Discount code" }).fill("ten");
  await ticketDesk.getByRole("button", { name: "Add discount code" }).click();
  await expect(ticketDesk.getByText("Discount code saved.", { exact: true })).toBeVisible({ timeout: 45_000 });

  const crew = await createSession("member");
  await applySession(buyer);
  const invited = await page.request.post(`/api/bff/productions/${licenseId}/invites`, {
    data: { email: `${crew.userId}@example.com`, positions: ["crew"] },
  });
  expect(invited.ok(), await invited.text()).toBeTruthy();
  const token = ((await invited.json()) as { invite: { acceptPath?: string } }).invite.acceptPath?.split("/").pop() ?? "";
  await applySession(crew);
  expect((await page.request.post("/api/bff/productions/invites/accept", { data: { token } })).ok()).toBeTruthy();
  await page.goto(`/app/productions/${licenseId}/tickets`);
  await expect(main(page).getByText("Only production staff can add offers.")).toBeVisible({ timeout: 45_000 });
  await expect(main(page).getByRole("button", { name: "Add offer" })).toHaveCount(0);
  const denied = await page.request.post(`/api/bff/productions/${licenseId}/offers`, {
    data: { name: "Rush", priceCents: 500, quantity: 1 },
  });
  expect(denied.ok()).toBeFalsy();

  await applySession(outsider);
  await page.goto(`/productions/${licenseId}/tickets`);
  const sale = main(page);
  await expect(sale.getByRole("option", { name: "Adult" })).toBeAttached({ timeout: 45_000 });
  await expect(sale.getByText("$10.00 each")).toBeVisible();
  await sale.getByRole("textbox", { name: "Referral code" }).fill("harbor");
  await expect(sale.getByText("You have unsaved changes.")).toBeVisible();
  await page.getByRole("link", { name: "Musical Lab" }).click();
  await expect(page.getByRole("alertdialog", { name: "Discard unsaved changes?" })).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Stay" }).click();
  await expect(sale.getByRole("textbox", { name: "Referral code" })).toHaveValue("harbor");
  await sale.getByRole("textbox", { name: "Discount code" }).fill("ten");
  await sale.getByRole("button", { name: "See total" }).click();
  await expect(sale.getByText("Total $18.00.", { exact: true })).toBeVisible({ timeout: 45_000 });
  await sale.getByRole("button", { name: "Place order" }).click();
  await expect(sale.getByText("This order is unpaid.", { exact: true })).toBeVisible({ timeout: 45_000 });
  await expect(sale.getByText(/Total \$18\.00/)).toBeVisible();
  await expect(sale.getByText("Payment goes through Zeffy in the next step.")).toBeVisible();
  const orderId = ((await sale.getByText(/^Order /).textContent()) ?? "").replace("Order ", "").trim();

  await applySession(buyer);
  await page.goto(`/app/productions/${licenseId}/tickets`);
  const reconcile = main(page);
  await reconcile.getByRole("tab", { name: "Payments" }).click();
  await reconcile.getByLabel("Order", { exact: true }).fill(orderId);
  await reconcile.getByLabel("Reference", { exact: true }).fill("Check 101");
  await reconcile.getByRole("button", { name: "Mark paid" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Mark paid", exact: true }).click();
  await expect(reconcile.getByText("Payment recorded.", { exact: true })).toBeVisible({ timeout: 45_000 });
  await reconcile.getByRole("tab", { name: "Sellers" }).click();
  await expect(reconcile.getByText(`(${buyer.userId}@example.com) · 2`)).toBeVisible({ timeout: 45_000 });
});
