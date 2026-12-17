import { quote, createTicketService, type Offer, type TicketOrder, type TicketRepository } from "@/server/tickets/ticket-service";

describe("ticket quote", () => {
  it("ignores a client total and rejects a mixed discount", () => {
    expect(quote(1000, 2, { amountCents: null, percent: 10 })).toEqual({ subtotalCents: 2000, discountCents: 200, totalCents: 1800 });
    expect(() => quote(1000, 1, { amountCents: 100, percent: 10 })).toThrow("A discount is an amount or a percent");
  });
});

function fixture() {
  const offers: Offer[] = [{ id: "offer_1", licenseId: "lic_a", eventId: null, name: "Adult", priceCents: 1000, quantity: 2 }];
  const orders: Array<TicketOrder & { tenantId: string }> = [];
  const repository: TicketRepository = {
    license: async (id) => (id === "lic_a" ? { producerTenantId: "tenant_school_a", status: "accepted" } : null),
    role: async (_tenantId, userId) => (userId === "user_admin" ? "owner" : "member"),
    assignments: async () => [{ userId: "user_seller", position: "cast" }],
    offers: async () => offers,
    offer: async (tenantId, offerId) => (tenantId === "tenant_school_a" ? offers.find((offer) => offer.id === offerId) ?? null : null),
    insertOffer: async (_tenantId, offer) => {
      offers.push(offer);
    },
    referral: async (tenantId, licenseId, code) => (tenantId === "tenant_school_a" && licenseId === "lic_a" && code === "HARBOR" ? { id: "refer_1", userId: "user_seller", licenseId } : null),
    referrals: async () => [{ id: "refer_1", userId: "user_seller" }],
    insertReferral: async () => undefined,
    discount: async (_tenantId, licenseId, code) => (licenseId === "lic_a" && code === "TEN" ? { id: "discount_1", code, amountCents: null, percent: 10 } : null),
    insertDiscount: async () => undefined,
    orders: async (tenantId, licenseId) => orders.filter((order) => order.tenantId === tenantId && order.licenseId === licenseId),
    order: async (tenantId, orderId) => orders.find((order) => order.tenantId === tenantId && order.id === orderId) ?? null,
    insertOrder: async (tenantId, order) => {
      orders.push({ ...order, tenantId });
    },
    saveOrder: async (tenantId, order) => {
      const index = orders.findIndex((row) => row.tenantId === tenantId && row.id === order.id);
      if (index >= 0) orders[index] = { ...order, tenantId };
    },
    seats: async () => [
      { id: "seat_a", chartId: "chart_1", section: "Orchestra", row: "A", label: "A1" },
      { id: "seat_b", chartId: "chart_1", section: "Orchestra", row: "A", label: "A2" },
    ],
  };
  let n = 0;
  const service = createTicketService(repository, { isStaff: async (actor) => actor.userId === "user_staff", createId: (prefix) => `${prefix}_${++n}` });
  return { service, orders, offers };
}

const admin = { tenantId: "tenant_school_a", userId: "user_admin", email: null, method: "session" as const };
const buyer = { tenantId: "tenant_musical_lab", userId: "user_buyer", email: null, method: "session" as const };

describe("ticket orders", () => {
  it("holds inventory, ignores unpaid leaderboard rows, and refuses an outside referral", async () => {
    const { service } = fixture();
    await expect(service.createReferralCode(admin, "lic_a", { userId: "user_missing", code: "NOPE" })).rejects.toThrow("someone on this production");
    const order = await service.createOrder(buyer, "lic_a", { offerId: "offer_1", quantity: 2, referralCode: "HARBOR", discountCode: "TEN", totalCents: 1 });
    expect(order?.totalCents).toBe(1800);
    await expect(service.createOrder(buyer, "lic_a", { offerId: "offer_1", quantity: 1 })).rejects.toThrow("Not enough tickets remain");
    expect(await service.leaderboard(admin, "lic_a")).toEqual([]);
    await expect(service.recordPaid(buyer, order?.id ?? "", "zeffy_1")).rejects.toThrow("Only staff can confirm");
    await service.recordPaid({ ...admin, userId: "user_staff" }, order?.id ?? "", "zeffy_1");
    expect(await service.leaderboard(admin, "lic_a")).toEqual([{ userId: "user_seller", tickets: 2 }]);
    expect(await service.createOrder({ ...buyer, tenantId: "tenant_school_b" }, "lic_a", { offerId: "offer_1", quantity: 1 })).toBeNull();
  });

  it("refuses to sell a held seat on a second order", async () => {
    const { service, offers } = fixture();
    offers[0].chartId = "chart_1";
    const first = await service.createOrder(buyer, "lic_a", { offerId: "offer_1", quantity: 1, seatIds: ["seat_a"] });
    expect(first?.tickets[0]?.seatId).toBe("seat_a");
    await expect(service.createOrder(buyer, "lic_a", { offerId: "offer_1", quantity: 1, seatIds: ["seat_a"] })).rejects.toThrow("held seat");
  });

  it("refuses a cast member creating an offer", async () => {
    const { service } = fixture();
    await expect(
      service.createOffer({ tenantId: "tenant_school_a", userId: "user_seller", email: null, method: "session" }, "lic_a", { name: "Rush", priceCents: 500, quantity: 1 }),
    ).rejects.toThrow("Only production staff can manage tickets");
  });
});
