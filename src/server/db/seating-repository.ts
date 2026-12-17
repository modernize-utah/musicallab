import { withScope } from "@/server/db/scoped";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { takenSeatIds, type DoorOrder, type DoorTicket, type SeatingRepository } from "@/server/tickets/seating-service";
import { text } from "@/server/db/row";

const platform = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };
const ADMIN = new Set(["owner", "producer_admin"]);

function ticketFrom(row: Record<string, unknown>): DoorTicket {
  return {
    id: text(row.id),
    orderId: text(row.orderId),
    checkedInAt: row.checkedInAt instanceof Date ? row.checkedInAt.toISOString() : null,
    seatId: typeof row.seatId === "string" ? row.seatId : null,
    assigneeName: text(row.assigneeName),
    assigneeEmail: text(row.assigneeEmail),
    checkInTokenHash: text(row.checkInTokenHash),
  };
}

export function seatingRepository(): SeatingRepository {
  async function load(tenantId: string, orderId: string): Promise<DoorOrder | null> {
    const row = await withScope({ type: "tenant", tenantId }, async (db) => db.prodOrder.findFirst({ where: { id: orderId } }));
    if (!row) return null;
    const tickets = await withScope({ type: "tenant", tenantId }, async (db) => db.prodTicket.findMany({ where: { orderId } }));
    return {
      id: text(row.id),
      tenantId,
      licenseId: text(row.licenseId),
      buyerUserId: typeof row.buyerUserId === "string" ? row.buyerUserId : null,
      status: text(row.status),
      groupTokenHash: text(row.groupTokenHash),
      tickets: tickets.map((ticket) => ticketFrom(ticket)),
    };
  }

  return {
    async license(id) {
      const row = await withScope(platform, async (db) => db.labLicense.findFirst({ where: { id } }));
      if (!row) return null;
      return { producerTenantId: text(row.producerTenantId), status: text(row.status) };
    },
    async canEdit(tenantId, licenseId, userId) {
      const role = await withScope({ type: "tenant", tenantId }, async (db) => db.membership.findFirst({ where: { userId } }));
      if (ADMIN.has(text(role?.role))) return true;
      const assignments = await withScope({ type: "tenant", tenantId }, async (db) => db.prodAssignment.findMany({ where: { licenseId, userId } }));
      return assignments.some((row) => text(row.position) === "staff");
    },
    async seats(tenantId, chartId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodSeat.findMany({ where: { chartId } }));
      return rows.map((row) => ({
        id: text(row.id),
        chartId: text(row.chartId),
        section: text(row.section),
        row: text(row.row),
        label: text(row.label),
      }));
    },
    async insertChart(tenantId, chart) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodChart.create({ data: { id: chart.id, tenantId, licenseId: chart.licenseId, name: chart.name } });
      });
    },
    async charts(tenantId, licenseId) {
      const charts = await withScope({ type: "tenant", tenantId }, async (db) => db.prodChart.findMany({ where: { licenseId } }));
      const seats = await withScope({ type: "tenant", tenantId }, async (db) => db.prodSeat.findMany({}));
      const orders = await withScope({ type: "tenant", tenantId }, async (db) => db.prodOrder.findMany({ where: { licenseId } }));
      const tickets = await withScope({ type: "tenant", tenantId }, async (db) => db.prodTicket.findMany({}));
      const taken = takenSeatIds(
        orders.map((order) => ({
          status: text(order.status),
          tickets: tickets
            .filter((ticket) => text(ticket.orderId) === text(order.id))
            .map((ticket) => ({ seatId: typeof ticket.seatId === "string" ? ticket.seatId : null, status: text(ticket.status) })),
        })),
      );
      return charts.map((chart) => ({
        id: text(chart.id),
        name: text(chart.name),
        seats: seats
          .filter((seat) => text(seat.chartId) === text(chart.id))
          .map((seat) => ({
            id: text(seat.id),
            chartId: text(seat.chartId),
            section: text(seat.section),
            row: text(seat.row),
            label: text(seat.label),
            free: !taken.has(text(seat.id)),
          })),
      }));
    },
    async insertSeats(tenantId, seats) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        for (const seat of seats) {
          await db.prodSeat.create({ data: { id: seat.id, tenantId, chartId: seat.chartId, section: seat.section, row: seat.row, label: seat.label } });
        }
      });
    },
    async orderByHash(hash) {
      const scope = { type: "check-in" as const, tokenHash: hash };
      const ticket = await withScope(scope, async (db) => db.prodTicket.findFirst({ where: { checkInTokenHash: hash } }));
      if (ticket) {
        const order = await load(text(ticket.tenantId), text(ticket.orderId));
        return order ? { order, ticketId: text(ticket.id) } : null;
      }
      const group = await withScope(scope, async (db) => db.prodOrder.findFirst({ where: { groupTokenHash: hash } }));
      if (!group) return null;
      const order = await load(text(group.tenantId), text(group.id));
      return order ? { order, ticketId: null } : null;
    },
    async orderForTicket(tenantId, ticketId) {
      const ticket = await withScope({ type: "tenant", tenantId }, async (db) => db.prodTicket.findFirst({ where: { id: ticketId } }));
      if (!ticket) return null;
      return load(tenantId, text(ticket.orderId));
    },
    async saveOrder(tenantId, order) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodOrder.updateMany({ where: { id: order.id }, data: { groupTokenHash: order.groupTokenHash, status: order.status } });
        for (const ticket of order.tickets) {
          await db.prodTicket.updateMany({
            where: { id: ticket.id },
            data: {
              assigneeName: ticket.assigneeName,
              assigneeEmail: ticket.assigneeEmail,
              checkInTokenHash: ticket.checkInTokenHash,
              checkedInAt: ticket.checkedInAt ? new Date(ticket.checkedInAt) : null,
              seatId: ticket.seatId,
              status: "issued",
            },
          });
        }
      });
    },
  };
}
