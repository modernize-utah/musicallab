import { withScope } from "@/server/db/scoped";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type { Discount, Offer, TicketOrder, TicketRepository } from "@/server/tickets/ticket-service";
import { text } from "@/server/db/row";

const platform = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };

function orderFrom(row: Record<string, unknown>, tickets: TicketOrder["tickets"]): TicketOrder {
  return {
    id: text(row.id),
    licenseId: text(row.licenseId),
    buyerUserId: typeof row.buyerUserId === "string" ? row.buyerUserId : null,
    referralCodeId: typeof row.referralCodeId === "string" ? row.referralCodeId : null,
    discountCodeId: typeof row.discountCodeId === "string" ? row.discountCodeId : null,
    subtotalCents: Number(row.subtotalCents),
    discountCents: Number(row.discountCents),
    totalCents: Number(row.totalCents),
    status: text(row.status) as TicketOrder["status"],
    reference: text(row.zeffyReference),
    tickets,
  };
}

export function ticketRepository(): TicketRepository {
  return {
    async license(id) {
      const row = await withScope(platform, async (db) => db.labLicense.findFirst({ where: { id } }));
      if (!row) return null;
      const status = text(row.status);
      return { producerTenantId: text(row.producerTenantId), status: status === "awaiting_payment" || status === "void" ? status : "accepted" };
    },
    async role(tenantId, userId) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) => db.membership.findFirst({ where: { userId } }));
      return row ? text(row.role) : null;
    },
    async assignments(tenantId, licenseId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodAssignment.findMany({ where: { licenseId } }));
      return rows.map((row) => ({ userId: text(row.userId), position: text(row.position) }));
    },
    async offers(tenantId, licenseId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodOffer.findMany({ where: { licenseId } }));
      return rows.map((row) => ({
        id: text(row.id),
        licenseId: text(row.licenseId),
        eventId: typeof row.eventId === "string" ? row.eventId : null,
        name: text(row.name),
        priceCents: Number(row.priceCents),
        quantity: Number(row.quantity),
        chartId: typeof row.chartId === "string" ? row.chartId : null,
      }));
    },
    async offer(tenantId, offerId) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) => db.prodOffer.findFirst({ where: { id: offerId } }));
      if (!row) return null;
      return {
        id: text(row.id),
        licenseId: text(row.licenseId),
        eventId: typeof row.eventId === "string" ? row.eventId : null,
        name: text(row.name),
        priceCents: Number(row.priceCents),
        quantity: Number(row.quantity),
        chartId: typeof row.chartId === "string" ? row.chartId : null,
      };
    },
    async insertOffer(tenantId, offer: Offer) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodOffer.create({
          data: { id: offer.id, tenantId, licenseId: offer.licenseId, eventId: offer.eventId, name: offer.name, priceCents: offer.priceCents, quantity: offer.quantity, chartId: offer.chartId ?? null },
        });
      });
    },
    async referral(tenantId, licenseId, code) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) => db.prodReferralCode.findFirst({ where: { licenseId, code } }));
      return row ? { id: text(row.id), userId: text(row.userId), licenseId: text(row.licenseId) } : null;
    },
    async referrals(tenantId, licenseId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodReferralCode.findMany({ where: { licenseId } }));
      return rows.map((row) => ({ id: text(row.id), userId: text(row.userId) }));
    },
    async insertReferral(tenantId, row) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodReferralCode.create({ data: { id: row.id, tenantId, licenseId: row.licenseId, userId: row.userId, code: row.code } });
      });
    },
    async discount(tenantId, licenseId, code) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) => db.prodDiscountCode.findFirst({ where: { licenseId, code } }));
      if (!row) return null;
      const discount: Discount = {
        id: text(row.id),
        code: text(row.code),
        amountCents: typeof row.amountCents === "number" ? row.amountCents : null,
        percent: typeof row.percent === "number" ? row.percent : null,
      };
      return discount;
    },
    async insertDiscount(tenantId, row) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodDiscountCode.create({
          data: { id: row.id, tenantId, licenseId: row.licenseId, code: row.code, amountCents: row.amountCents, percent: row.percent },
        });
      });
    },
    async orders(tenantId, licenseId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodOrder.findMany({ where: { licenseId } }));
      const tickets = await withScope({ type: "tenant", tenantId }, async (db) => db.prodTicket.findMany({}));
      return rows.map((row) =>
        orderFrom(
          row,
          tickets
            .filter((ticket) => text(ticket.orderId) === text(row.id))
            .map((ticket) => ({
              id: text(ticket.id),
              offerId: text(ticket.offerId),
              status: text(ticket.status) === "void" ? "void" as const : "issued" as const,
              seatId: typeof ticket.seatId === "string" ? ticket.seatId : null,
            })),
        ),
      );
    },
    async order(tenantId, orderId) {
      const direct = await withScope({ type: "tenant", tenantId }, async (db) => db.prodOrder.findFirst({ where: { id: orderId } }));
      if (!direct) return null;
      return (await this.orders(tenantId, text(direct.licenseId))).find((row) => row.id === orderId) ?? null;
    },
    async insertOrder(tenantId, order) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodOrder.create({
          data: {
            id: order.id,
            tenantId,
            licenseId: order.licenseId,
            buyerUserId: order.buyerUserId,
            referralCodeId: order.referralCodeId,
            discountCodeId: order.discountCodeId,
            subtotalCents: order.subtotalCents,
            discountCents: order.discountCents,
            totalCents: order.totalCents,
            status: order.status,
            zeffyReference: order.reference,
            groupTokenHash: order.groupTokenHash ?? "",
          },
        });
        for (const ticket of order.tickets) {
          await db.prodTicket.create({
            data: {
              id: ticket.id,
              tenantId,
              orderId: order.id,
              offerId: ticket.offerId,
              status: ticket.status,
              seatId: ticket.seatId ?? null,
              checkInTokenHash: ticket.checkInTokenHash ?? "",
            },
          });
        }
      });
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
    async saveOrder(tenantId, order) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodOrder.updateMany({ where: { id: order.id }, data: { status: order.status, zeffyReference: order.reference } });
        for (const ticket of order.tickets) {
          await db.prodTicket.updateMany({ where: { id: ticket.id }, data: { status: ticket.status } });
        }
      });
    },
  };
}
