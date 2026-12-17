import { Hono } from "hono";
import { apiErrorHandler } from "@/server/api/hono-helpers";
import type { Actor } from "@/server/auth/actor";
import { registerSeatingRoutes } from "@/server/api/seating-routes";
import { createSeatingService, type DoorOrder, type SeatingRepository } from "@/server/tickets/seating-service";
import { issueToken } from "@/server/ids";

const staff: Actor = { tenantId: "tenant_a", userId: "user_staff", email: null, method: "session" };
const cast: Actor = { tenantId: "tenant_a", userId: "user_cast", email: null, method: "session" };
const outsider: Actor = { tenantId: "tenant_b", userId: "user_other", email: null, method: "session" };

function appFor(actor: Actor, orders: DoorOrder[]) {
  const repository: SeatingRepository = {
    license: async () => ({ producerTenantId: "tenant_a", status: "accepted" }),
    canEdit: async (_tenantId, _licenseId, userId) => userId === "user_staff",
    seats: async () => [],
    insertChart: async () => undefined,
    insertSeats: async () => undefined,
    charts: async () => [],
    orderByHash: async (hash) => {
      const order = orders.find((row) => row.groupTokenHash === hash);
      return order ? { order, ticketId: null } : null;
    },
    orderForTicket: async () => null,
    saveOrder: async (_tenantId, order) => {
      const index = orders.findIndex((row) => row.id === order.id);
      if (index >= 0) orders[index] = order;
    },
  };
  const seating = createSeatingService(repository);
  const app = new Hono<{ Variables: { actor: Actor } }>();
  app.onError(apiErrorHandler);
  app.use("*", async (c, next) => {
    c.set("actor", actor);
    await next();
  });
  registerSeatingRoutes(app, seating);
  return app;
}

describe("check-in route", () => {
  it("marks one order, leaves another order alone, and refuses cast and another company", async () => {
    const token = issueToken("group-token");
    const orders: DoorOrder[] = [
      {
        id: "order_a",
        tenantId: "tenant_a",
        licenseId: "license_1",
        buyerUserId: "user_buyer",
        status: "paid",
        groupTokenHash: token.hash,
        tickets: [
          { id: "ticket_1", orderId: "order_a", checkedInAt: null, seatId: "seat_a", assigneeName: "", assigneeEmail: "", checkInTokenHash: "" },
          { id: "ticket_2", orderId: "order_a", checkedInAt: null, seatId: "seat_b", assigneeName: "", assigneeEmail: "", checkInTokenHash: "" },
          { id: "ticket_3", orderId: "order_a", checkedInAt: null, seatId: "seat_c", assigneeName: "", assigneeEmail: "", checkInTokenHash: "" },
          { id: "ticket_4", orderId: "order_b", checkedInAt: null, seatId: "seat_d", assigneeName: "", assigneeEmail: "", checkInTokenHash: "" },
        ],
      },
    ];
    const staffApp = appFor(staff, orders);
    const checked = await staffApp.request("/check-in", { method: "POST", body: JSON.stringify({ token: token.token, mode: "group" }) });
    expect(checked.status).toBe(200);
    expect((await checked.json()) as { marked: string[] }).toMatchObject({ marked: ["ticket_1", "ticket_2", "ticket_3"] });
    expect(orders[0].tickets.find((ticket) => ticket.id === "ticket_4")?.checkedInAt).toBeNull();
    expect((await appFor(cast, orders).request("/check-in", { method: "POST", body: JSON.stringify({ token: token.token, mode: "group" }) })).status).toBe(403);
    expect((await appFor(outsider, orders).request("/check-in", { method: "POST", body: JSON.stringify({ token: token.token, mode: "group" }) })).status).toBe(404);
  });
});
