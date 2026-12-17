import { ValidationError } from "@/lib/errors";
import type { TicketService } from "@/server/tickets/ticket-service";
import { DEFAULT_KEYS, TENANT_A } from "@/test/actors";
import { call, createTestApi } from "@/test/api";
import { fake, ownedBy } from "@/test/fakes";

function setup() {
  const tickets = fake<TicketService>("tickets", {
    createOffer: ownedBy(TENANT_A, { id: "offer_1" }),
    createOrder: jest.fn(async (actor: { tenantId: string | null }, _licenseId: string, input: { quantity: number }) => {
      if (input.quantity < 1) throw new ValidationError("Choose at least one ticket");
      return actor.tenantId === TENANT_A ? { id: "order_1" } : null;
    }),
    recordPaid: ownedBy(TENANT_A, { id: "order_1", status: "paid" }),
    leaderboard: ownedBy(TENANT_A, [{ userId: "user_a", sold: 3 }]),
  } as Partial<TicketService>);
  return { api: createTestApi({ tickets }), tickets };
}

describe("ticket API", () => {
  it("creates an offer in cents for the owning tenant and 404s for another", async () => {
    const { api, tickets } = setup();
    const offer = { name: "Adult", priceCents: 1500, quantity: 100 };

    expect((await call(api, "/productions/license_1/offers", { key: "wak_a", body: offer })).status).toBe(201);
    expect(tickets.createOffer).toHaveBeenCalledWith(DEFAULT_KEYS.wak_a, "license_1", offer);
    expect((await call(api, "/productions/license_1/offers", { key: "wak_b", body: offer })).status).toBe(404);
    expect((await call(api, "/productions/license_1/offers", { key: "wak_a", body: { ...offer, priceCents: 15.5 } })).status).toBe(400);
  });

  it("maps a service validation error on an order to 400", async () => {
    const { api } = setup();

    const order = await call(api, "/productions/license_1/orders", { key: "wak_a", body: { offerId: "offer_1", quantity: 0 } });
    expect(order.status).toBe(400);
    expect(await order.json()).toEqual({ error: "Choose at least one ticket" });
    expect((await call(api, "/productions/license_1/orders", { key: "wak_a", body: { offerId: "offer_1", quantity: 2 } })).status).toBe(201);
  });

  it("records a payment reference and serves the leaderboard", async () => {
    const { api, tickets } = setup();

    expect((await call(api, "/orders/order_1/paid", { key: "wak_a", body: { reference: "Z-1" } })).status).toBe(200);
    expect(tickets.recordPaid).toHaveBeenCalledWith(DEFAULT_KEYS.wak_a, "order_1", "Z-1");
    expect((await call(api, "/orders/order_1/paid", { key: "wak_a", body: {} })).status).toBe(400);
    expect(await (await call(api, "/productions/license_1/ticket-leaderboard", { key: "wak_a" })).json()).toEqual({
      leaderboard: [{ userId: "user_a", sold: 3 }],
    });
    expect((await call(api, "/productions/license_1/ticket-leaderboard")).status).toBe(401);
  });
});
