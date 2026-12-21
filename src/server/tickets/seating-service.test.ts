import type { Actor } from "@/server/auth/actor";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";
import { applyCheckIn, claimSeats, createSeatingService, takenSeatIds, type DoorOrder, type SeatingRepository } from "@/server/tickets/seating-service";
import { issueToken } from "@/server/ids";

const tickets = [
  { id: "ticket_1", orderId: "order_a", checkedInAt: null },
  { id: "ticket_2", orderId: "order_a", checkedInAt: null },
  { id: "ticket_3", orderId: "order_a", checkedInAt: null },
  { id: "ticket_4", orderId: "order_b", checkedInAt: null },
];

describe("check-in", () => {
  it("marks one order as a group and leaves the second scan unchanged", () => {
    const first = applyCheckIn(tickets, "order_a", "group", "ticket_1", "2026-06-01T19:00:00.000Z");
    expect(first.marked).toEqual(["ticket_1", "ticket_2", "ticket_3"]);
    expect(first.tickets.find((ticket) => ticket.id === "ticket_4")?.checkedInAt).toBeNull();
    const second = applyCheckIn(first.tickets, "order_a", "ticket", "ticket_1", "2026-06-01T19:05:00.000Z");
    expect(second.marked).toEqual([]);
    expect(second.already).toEqual(["ticket_1"]);
    expect(second.tickets.find((ticket) => ticket.id === "ticket_1")?.checkedInAt).toBe("2026-06-01T19:00:00.000Z");
  });

  it("changes the hash when the token rotates", () => {
    const first = issueToken("alpha-token-value");
    const second = issueToken("beta-token-value");
    expect(first.hash).not.toBe(second.hash);
  });

  it("keeps a seat on a pending order and releases it when that order is cancelled", () => {
    const pending = takenSeatIds([{ status: "awaiting_payment", tickets: [{ seatId: "seat_a", status: "issued" }] }]);
    expect(pending.has("seat_a")).toBe(true);
    const released = takenSeatIds([{ status: "cancelled", tickets: [{ seatId: "seat_a", status: "void" }] }]);
    expect(released.has("seat_a")).toBe(false);
  });

  it("refuses a held seat and a label that is already on the chart", async () => {
    const seats = [{ id: "seat_a", chartId: "chart_1", section: "Orchestra", row: "A", label: "A1" }];
    expect(() => claimSeats("chart_1", 1, ["seat_a"], seats, new Set(["seat_a"]))).toThrow(ValidationError);
    const orders: DoorOrder[] = [];
    const service = createSeatingService(memory(orders, seats));
    await expect(service.addSeats(staff, "license_1", "chart_1", [{ label: "A1" }])).rejects.toThrow("Two seats cannot share a label");
  });

  it("rotates the check-in hash when a buyer assigns the seat", async () => {
    const orders: DoorOrder[] = [paidOrder()];
    const service = createSeatingService(memory(orders));
    const first = issueToken("original-token");
    orders[0].tickets[0].checkInTokenHash = first.hash;
    await service.assignTicket(buyer, "ticket_1", { name: "Ada" });
    expect(orders[0].tickets[0].checkInTokenHash).not.toBe(first.hash);
    expect(orders[0].tickets[0].assigneeName).toBe("Ada");
  });

  it("checks in a paid group and refuses a cast member, another company, and an unpaid order", async () => {
    const token = issueToken("group-token");
    const orders: DoorOrder[] = [{ ...paidOrder(), groupTokenHash: token.hash }];
    const service = createSeatingService(memory(orders));
    const group = await service.checkIn(staff, token.token, "group");
    expect(group?.marked).toEqual(["ticket_1", "ticket_2"]);
    const again = await service.checkIn(staff, token.token, "group");
    expect(again?.already).toEqual(["ticket_1", "ticket_2"]);
    await expect(service.checkIn(cast, token.token, "group")).rejects.toThrow(TenantScopeError);
    expect(await service.checkIn(outsider, token.token, "group")).toBeNull();
    orders[0].status = "awaiting_payment";
    orders[0].tickets = orders[0].tickets.map((ticket) => ({ ...ticket, checkedInAt: null }));
    await expect(service.checkIn(staff, token.token, "group")).rejects.toThrow("Unpaid orders cannot be checked in");
  });

  it("previews a party without marking tickets, and a single ticket names who arrived", async () => {
    const group = issueToken("group-token");
    const ticket = issueToken("ticket-token");
    const orders: DoorOrder[] = [{ ...paidOrder(), groupTokenHash: group.hash }];
    orders[0].tickets[0].checkInTokenHash = ticket.hash;
    orders[0].tickets[0].assigneeName = "Ada";
    const service = createSeatingService(memory(orders));

    const preview = await service.previewCheckIn(staff, group.token, "group");
    expect(preview?.tickets.map((row) => row.id)).toEqual(["ticket_1", "ticket_2"]);
    expect(orders[0].tickets.every((row) => row.checkedInAt === null)).toBe(true);

    const one = await service.checkIn(staff, ticket.token, "ticket");
    expect(one?.marked).toEqual(["ticket_1"]);
    expect(one?.tickets.find((row) => row.id === "ticket_1")?.who).toBe("Ada");
    expect(orders[0].tickets[1].checkedInAt).toBeNull();

    await expect(service.checkIn(staff, group.token, "ticket")).rejects.toThrow("whole order");
  });
});

const staff: Actor = { tenantId: "tenant_a", userId: "user_staff", email: "staff@example.com", method: "session" };
const buyer: Actor = { tenantId: "tenant_a", userId: "user_buyer", email: "buyer@example.com", method: "session" };
const cast: Actor = { tenantId: "tenant_a", userId: "user_cast", email: "cast@example.com", method: "session" };
const outsider: Actor = { tenantId: "tenant_b", userId: "user_other", email: "other@example.com", method: "session" };

function paidOrder(): DoorOrder {
  return {
    id: "order_a",
    tenantId: "tenant_a",
    licenseId: "license_1",
    buyerUserId: "user_buyer",
    status: "paid",
    groupTokenHash: "",
    tickets: [
      { id: "ticket_1", orderId: "order_a", checkedInAt: null, seatId: "seat_a", assigneeName: "", assigneeEmail: "", checkInTokenHash: "" },
      { id: "ticket_2", orderId: "order_a", checkedInAt: null, seatId: "seat_b", assigneeName: "", assigneeEmail: "", checkInTokenHash: "" },
      { id: "ticket_4", orderId: "order_b", checkedInAt: null, seatId: "seat_c", assigneeName: "", assigneeEmail: "", checkInTokenHash: "" },
    ],
  };
}

function memory(orders: DoorOrder[], seats = [{ id: "seat_a", chartId: "chart_1", section: "", row: "", label: "A1" }]): SeatingRepository {
  return {
    license: async () => ({ producerTenantId: "tenant_a", status: "accepted" }),
    canEdit: async (_tenantId, _licenseId, userId) => userId === "user_staff",
    seats: async () => seats,
    insertChart: async () => undefined,
    insertSeats: async () => undefined,
    charts: async () => [],
    orderByHash: async (hash) => {
      const order = orders.find((row) => row.groupTokenHash === hash || row.tickets.some((ticket) => ticket.checkInTokenHash === hash));
      if (!order) return null;
      const ticket = order.tickets.find((row) => row.checkInTokenHash === hash);
      return { order, ticketId: ticket?.id ?? null };
    },
    orderForTicket: async (tenantId, ticketId) => orders.find((order) => order.tenantId === tenantId && order.tickets.some((ticket) => ticket.id === ticketId)) ?? null,
    saveOrder: async (_tenantId, order) => {
      const index = orders.findIndex((row) => row.id === order.id);
      if (index >= 0) orders[index] = order;
    },
  };
}
