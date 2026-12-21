import type { Actor } from "@/server/auth/actor";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";
import { createId, hashToken, issueToken } from "@/server/ids";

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

export function takenSeatIds(orders: Array<{ status: string; tickets: Array<{ seatId?: string | null; status: string }> }>) {
  const ids = new Set<string>();
  for (const order of orders) {
    if (order.status !== "awaiting_payment" && order.status !== "paid") continue;
    for (const ticket of order.tickets) {
      if (ticket.status === "issued" && ticket.seatId) ids.add(ticket.seatId);
    }
  }
  return ids;
}

export type ChartSeat = { id: string; chartId: string; section: string; row: string; label: string };
export type DoorTicket = CheckTicket & {
  seatId: string | null;
  assigneeName: string;
  assigneeEmail: string;
  checkInTokenHash: string;
};
export type DoorOrder = {
  id: string;
  tenantId: string;
  licenseId: string;
  buyerUserId: string | null;
  status: string;
  groupTokenHash: string;
  tickets: DoorTicket[];
};

export type SeatingRepository = {
  license(licenseId: string): Promise<{ producerTenantId: string; status: string } | null>;
  canEdit(tenantId: string, licenseId: string, userId: string): Promise<boolean>;
  seats(tenantId: string, chartId: string): Promise<ChartSeat[]>;
  insertChart(tenantId: string, chart: { id: string; licenseId: string; name: string }): Promise<void>;
  insertSeats(tenantId: string, seats: ChartSeat[]): Promise<void>;
  charts(tenantId: string, licenseId: string): Promise<Array<{ id: string; name: string; seats: Array<ChartSeat & { free: boolean }> }>>;
  orderByHash(hash: string): Promise<{ order: DoorOrder; ticketId: string | null } | null>;
  orderForTicket(tenantId: string, ticketId: string): Promise<DoorOrder | null>;
  saveOrder(tenantId: string, order: DoorOrder): Promise<void>;
};

export function claimSeats(chartId: string | null | undefined, quantity: number, seatIds: string[] | undefined, seats: ChartSeat[], taken: Set<string>) {
  if (!chartId) return [];
  if (!seatIds || seatIds.length !== quantity) throw new ValidationError("Choose one seat for each ticket");
  const byId = new Map(seats.map((seat) => [seat.id, seat]));
  for (const id of seatIds) {
    const seat = byId.get(id);
    if (!seat || seat.chartId !== chartId) throw new ValidationError("That seat is not on this chart");
    if (taken.has(id)) throw new ValidationError("A held seat cannot be sold on a second order");
  }
  return seatIds;
}

export function createSeatingService(repository: SeatingRepository) {
  async function doorOrder(actor: Actor, token: string, mode: "ticket" | "group") {
    if (!actor.tenantId || !actor.userId) return null;
    const found = await repository.orderByHash(hashToken(token));
    if (!found || found.order.tenantId !== actor.tenantId) return null;
    if (!(await repository.canEdit(found.order.tenantId, found.order.licenseId, actor.userId))) {
      throw new TenantScopeError("Only production staff can check people in");
    }
    if (found.order.status !== "paid") throw new ValidationError("Unpaid orders cannot be checked in");
    if (mode === "ticket" && !found.ticketId) throw new ValidationError("That token is for a whole order. Switch to Whole order.");
    return found;
  }

  async function describeTickets(order: DoorOrder, mode: "ticket" | "group", ticketId: string | null) {
    const charts = await repository.charts(order.tenantId, order.licenseId);
    const labels = new Map(charts.flatMap((chart) => chart.seats).map((seat) => [seat.id, seat.label]));
    const scoped = mode === "group" ? order.tickets.filter((ticket) => ticket.orderId === order.id) : order.tickets.filter((ticket) => ticket.id === ticketId);
    return scoped.map((ticket, index) => {
      const seat = ticket.seatId ? labels.get(ticket.seatId) : undefined;
      const who = ticket.assigneeName.trim() || "Unassigned";
      return { id: ticket.id, who, seat: seat ?? null, checkedIn: Boolean(ticket.checkedInAt) };
    });
  }

  return {
    async list(actor: Actor, licenseId: string) {
      const license = await repository.license(licenseId);
      if (!license || license.status === "void") return null;
      if (actor.tenantId && actor.tenantId !== license.producerTenantId && actor.tenantId !== PLATFORM_TENANT_ID) return null;
      return repository.charts(license.producerTenantId, licenseId);
    },
    async createChart(actor: Actor, licenseId: string, name: string) {
      const license = await repository.license(licenseId);
      if (!license || actor.tenantId !== license.producerTenantId) return null;
      if (!(await repository.canEdit(license.producerTenantId, licenseId, actor.userId ?? ""))) {
        throw new TenantScopeError("Only production staff can edit the chart");
      }
      const chart = { id: createId("chart"), licenseId, name: name.trim() || "House" };
      await repository.insertChart(license.producerTenantId, chart);
      return chart;
    },
    async addSeats(actor: Actor, licenseId: string, chartId: string, incoming: Array<{ section?: string; row?: string; label: string }>) {
      const license = await repository.license(licenseId);
      if (!license || actor.tenantId !== license.producerTenantId) return null;
      if (!(await repository.canEdit(license.producerTenantId, licenseId, actor.userId ?? ""))) {
        throw new TenantScopeError("Only production staff can edit the chart");
      }
      if (!incoming.length) throw new ValidationError("A chart needs at least one seat");
      const existing = await repository.seats(license.producerTenantId, chartId);
      const labels = new Set(existing.map((seat) => seat.label));
      const rows: ChartSeat[] = [];
      for (const seat of incoming) {
        const label = seat.label.trim();
        if (!label) throw new ValidationError("A chart needs at least one seat");
        if (labels.has(label)) throw new ValidationError("Two seats cannot share a label");
        labels.add(label);
        rows.push({ id: createId("seat"), chartId, section: seat.section?.trim() ?? "", row: seat.row?.trim() ?? "", label });
      }
      await repository.insertSeats(license.producerTenantId, rows);
      return rows;
    },
    async saveChart(actor: Actor, licenseId: string, name: string, incoming: Array<{ section?: string; row?: string; label: string }>) {
      if (!incoming.length) throw new ValidationError("A chart needs at least one seat");
      const labels = new Set<string>();
      for (const seat of incoming) {
        const label = seat.label.trim();
        if (!label) throw new ValidationError("A chart needs at least one seat");
        if (labels.has(label)) throw new ValidationError("Two seats cannot share a label");
        labels.add(label);
      }
      const license = await repository.license(licenseId);
      if (!license || actor.tenantId !== license.producerTenantId) return null;
      if (!(await repository.canEdit(license.producerTenantId, licenseId, actor.userId ?? ""))) {
        throw new TenantScopeError("Only production staff can edit the chart");
      }
      const chart = { id: createId("chart"), licenseId, name: name.trim() || "House" };
      await repository.insertChart(license.producerTenantId, chart);
      const seats = incoming.map((seat) => ({
        id: createId("seat"),
        chartId: chart.id,
        section: seat.section?.trim() ?? "",
        row: seat.row?.trim() ?? "",
        label: seat.label.trim(),
      }));
      await repository.insertSeats(license.producerTenantId, seats);
      return { chart, seats };
    },
    async assignTicket(actor: Actor, ticketId: string, assignee: { name: string; email?: string }) {
      if (!actor.tenantId || !actor.userId) return null;
      const order = await repository.orderForTicket(actor.tenantId, ticketId);
      if (!order) return null;
      const editor = await repository.canEdit(order.tenantId, order.licenseId, actor.userId);
      if (order.buyerUserId !== actor.userId && !editor) throw new TenantScopeError("Only the buyer or a company admin can assign a seat");
      const name = assignee.name.trim();
      if (!name) throw new ValidationError("An assigned seat needs a name");
      const token = issueToken();
      const tickets = order.tickets.map((ticket) =>
        ticket.id === ticketId
          ? { ...ticket, assigneeName: name, assigneeEmail: assignee.email?.trim() ?? "", checkInTokenHash: token.hash }
          : ticket,
      );
      await repository.saveOrder(order.tenantId, { ...order, tickets });
      return { token: token.token };
    },
    async previewCheckIn(actor: Actor, token: string, mode: "ticket" | "group") {
      const found = await doorOrder(actor, token, mode);
      if (!found) return null;
      return { tickets: await describeTickets(found.order, mode, found.ticketId) };
    },
    async checkIn(actor: Actor, token: string, mode: "ticket" | "group") {
      const found = await doorOrder(actor, token, mode);
      if (!found) return null;
      const ticketId = mode === "ticket" ? found.ticketId ?? "" : found.order.tickets[0]?.id ?? "";
      const result = applyCheckIn(found.order.tickets, found.order.id, mode, ticketId, new Date().toISOString());
      const tickets = result.tickets as DoorTicket[];
      await repository.saveOrder(found.order.tenantId, { ...found.order, tickets });
      const described = await describeTickets({ ...found.order, tickets }, mode, found.ticketId);
      return {
        marked: result.marked,
        already: result.already,
        tickets: described.map((ticket) => ({
          ...ticket,
          state: result.marked.includes(ticket.id) ? ("checked in" as const) : ("already in" as const),
        })),
      };
    },
  };
}

export type SeatingService = ReturnType<typeof createSeatingService>;
