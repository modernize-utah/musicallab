import { applyCheckIn, hashToken } from "@/server/tickets/seating-service";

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
    const first = hashToken("alpha-token-value");
    const second = hashToken("beta-token-value");
    expect(first.hash).not.toBe(second.hash);
  });
});
