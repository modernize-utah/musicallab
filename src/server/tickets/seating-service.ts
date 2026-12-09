import { createHash, randomBytes } from "node:crypto";
import { ValidationError } from "@/server/tenancy/errors";

export type CheckTicket = { id: string; orderId: string; checkedInAt: string | null };

export function applyCheckIn(tickets: CheckTicket[], orderId: string, mode: "ticket" | "group", ticketId: string, at: string) {
  const scope = mode === "group" ? tickets.filter((ticket) => ticket.orderId === orderId) : tickets.filter((ticket) => ticket.id === ticketId);
  if (!scope.length) throw new ValidationError("That ticket was not found");
  const marked: string[] = [];
  const already: string[] = [];
  const next = tickets.map((ticket) => {
    const inScope = scope.some((item) => item.id === ticket.id);
    if (!inScope) return ticket;
    if (ticket.checkedInAt) {
      already.push(ticket.id);
      return ticket;
    }
    marked.push(ticket.id);
    return { ...ticket, checkedInAt: at };
  });
  return { tickets: next, marked, already };
}

export function hashToken(token = randomBytes(24).toString("hex")) {
  return { token, hash: createHash("sha256").update(token).digest("hex") };
}
