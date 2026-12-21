import type { Actor } from "@/server/auth/actor";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { claimSeats, takenSeatIds, type ChartSeat } from "@/server/tickets/seating-service";
import { issueToken } from "@/server/ids";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";
import { createId as newId } from "@/server/ids";

export type Discount = { id: string; code: string; amountCents: number | null; percent: number | null };
export type Offer = { id: string; licenseId: string; eventId: string | null; name: string; priceCents: number; quantity: number; chartId?: string | null };
export type TicketOrder = {
  id: string;
  licenseId: string;
  buyerUserId: string | null;
  referralCodeId: string | null;
  discountCodeId: string | null;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  status: "awaiting_payment" | "paid" | "cancelled";
  reference: string;
  groupTokenHash?: string;
  groupToken?: string;
  tickets: Array<{ id: string; offerId: string; status: "issued" | "void"; seatId?: string | null; checkInTokenHash?: string; token?: string }>;
};

export function quote(priceCents: number, quantity: number, discount: { amountCents: number | null; percent: number | null } | null) {
  if (!Number.isInteger(quantity) || quantity < 1) throw new ValidationError("Quantity must be at least 1");
  if (!Number.isInteger(priceCents) || priceCents < 0) throw new ValidationError("Price is stored in cents");
  if (discount && discount.amountCents != null && discount.percent != null) throw new ValidationError("A discount is an amount or a percent");
  if (discount?.percent != null && (!Number.isInteger(discount.percent) || discount.percent < 1 || discount.percent > 100)) {
    throw new ValidationError("Percent is from 1 to 100");
  }
  const subtotalCents = priceCents * quantity;
  let discountCents = 0;
  if (discount?.percent != null) discountCents = Math.floor((subtotalCents * discount.percent) / 100);
  if (discount?.amountCents != null) discountCents = discount.amountCents;
  if (discountCents < 0) throw new ValidationError("A discount cannot be negative");
  if (discountCents > subtotalCents) discountCents = subtotalCents;
  return { subtotalCents, discountCents, totalCents: subtotalCents - discountCents };
}

const ADMIN = new Set(["owner", "producer_admin"]);

export type TicketRepository = {
  license(licenseId: string): Promise<{ producerTenantId: string; status: string } | null>;
  role(tenantId: string, userId: string): Promise<string | null>;
  assignments(tenantId: string, licenseId: string): Promise<Array<{ userId: string; position: string }>>;
  offers(tenantId: string, licenseId: string): Promise<Offer[]>;
  offer(tenantId: string, offerId: string): Promise<Offer | null>;
  insertOffer(tenantId: string, offer: Offer): Promise<void>;
  referral(tenantId: string, licenseId: string, code: string): Promise<{ id: string; userId: string; licenseId: string } | null>;
  referrals(tenantId: string, licenseId: string): Promise<Array<{ id: string; userId: string }>>;
  insertReferral(tenantId: string, row: { id: string; licenseId: string; userId: string; code: string }): Promise<void>;
  discount(tenantId: string, licenseId: string, code: string): Promise<Discount | null>;
  insertDiscount(tenantId: string, row: Discount & { licenseId: string }): Promise<void>;
  seats?(tenantId: string, chartId: string): Promise<ChartSeat[]>;
  orders(tenantId: string, licenseId: string): Promise<TicketOrder[]>;
  order(tenantId: string, orderId: string): Promise<TicketOrder | null>;
  insertOrder(tenantId: string, order: TicketOrder): Promise<void>;
  saveOrder(tenantId: string, order: TicketOrder): Promise<void>;
};

export function createTicketService(
  repository: TicketRepository,
  options: { isStaff: (actor: Actor) => Promise<boolean>; createId?: (prefix: string) => string },
) {
  const createId = options.createId ?? newId;

  async function gate(actor: Actor, licenseId: string, edit: boolean) {
    const license = await repository.license(licenseId);
    if (!license || license.status !== "accepted" || actor.tenantId !== license.producerTenantId || !actor.userId) return null;
    const role = await repository.role(license.producerTenantId, actor.userId);
    const assignments = await repository.assignments(license.producerTenantId, licenseId);
    const staff = assignments.some((row) => row.userId === actor.userId && row.position === "staff");
    if (edit && !ADMIN.has(role ?? "") && !staff) throw new TenantScopeError("Only production staff can manage tickets");
    if (!role && !assignments.some((row) => row.userId === actor.userId)) return null;
    return license;
  }

  function inventory(offer: Offer, orders: TicketOrder[]) {
    const issued = orders.flatMap((order) =>
      order.tickets
        .filter((ticket) => ticket.offerId === offer.id && ticket.status === "issued")
        .map(() => ({ status: order.status })),
    );
    const held = issued.filter((row) => row.status === "awaiting_payment").length;
    const sold = issued.filter((row) => row.status === "paid").length;
    return { limit: offer.quantity, remaining: offer.quantity - held - sold, held, sold };
  }

  function remaining(offer: Offer, orders: TicketOrder[]) {
    return inventory(offer, orders).remaining;
  }

  async function canManage(actor: Actor, license: { producerTenantId: string }, licenseId: string) {
    if (!actor.userId || actor.tenantId !== license.producerTenantId) return false;
    const role = await repository.role(license.producerTenantId, actor.userId);
    const assignments = await repository.assignments(license.producerTenantId, licenseId);
    return ADMIN.has(role ?? "") || assignments.some((row) => row.userId === actor.userId && row.position === "staff");
  }

  return {
    quote,
    async listOffers(actor: Actor, licenseId: string) {
      const license = await repository.license(licenseId);
      if (!license || license.status !== "accepted" || !actor.userId) return null;
      if (actor.tenantId && actor.tenantId !== license.producerTenantId && actor.tenantId !== PLATFORM_TENANT_ID) return null;
      const [offers, orders] = await Promise.all([
        repository.offers(license.producerTenantId, licenseId),
        repository.orders(license.producerTenantId, licenseId),
      ]);
      return {
        canManage: await canManage(actor, license, licenseId),
        offers: offers.map((offer) => ({ ...offer, ...inventory(offer, orders) })),
      };
    },
    async preview(actor: Actor, licenseId: string, input: { offerId: string; quantity: number; discountCode?: string }) {
      const license = await repository.license(licenseId);
      if (!license || license.status !== "accepted" || !actor.userId) return null;
      if (actor.tenantId && actor.tenantId !== license.producerTenantId && actor.tenantId !== PLATFORM_TENANT_ID) return null;
      const offer = await repository.offer(license.producerTenantId, input.offerId);
      if (!offer || offer.licenseId !== licenseId) return null;
      const discount = input.discountCode ? await repository.discount(license.producerTenantId, licenseId, input.discountCode.trim().toUpperCase()) : null;
      if (input.discountCode && !discount) throw new ValidationError("That discount code is not for this production");
      return quote(offer.priceCents, input.quantity, discount);
    },
    async createOffer(actor: Actor, licenseId: string, input: { name: string; priceCents: number; quantity: number; eventId?: string | null; chartId?: string | null }) {
      const license = await gate(actor, licenseId, true);
      if (!license) return null;
      if (!input.name.trim()) throw new ValidationError("An offer needs a name");
      const offer: Offer = {
        id: createId("offer"),
        licenseId,
        eventId: input.eventId ?? null,
        name: input.name.trim(),
        priceCents: input.priceCents,
        quantity: input.quantity,
        chartId: input.chartId ?? null,
      };
      if (offer.priceCents < 0 || offer.quantity < 1) throw new ValidationError("Set a price in cents and a quantity");
      await repository.insertOffer(license.producerTenantId, offer);
      return offer;
    },
    async createReferralCode(actor: Actor, licenseId: string, input: { userId: string; code: string }) {
      const license = await gate(actor, licenseId, true);
      if (!license) return null;
      const assigned = (await repository.assignments(license.producerTenantId, licenseId)).some((row) => row.userId === input.userId);
      if (!assigned) throw new ValidationError("A referral code belongs to someone on this production");
      const code = input.code.trim().toUpperCase();
      if (!code) throw new ValidationError("A referral code is required");
      if (await repository.referral(license.producerTenantId, licenseId, code)) throw new ValidationError("That code is already in use");
      const id = createId("refer");
      await repository.insertReferral(license.producerTenantId, { id, licenseId, userId: input.userId, code });
      return { id, code, userId: input.userId };
    },
    async createDiscountCode(actor: Actor, licenseId: string, input: { code: string; amountCents?: number | null; percent?: number | null }) {
      const license = await gate(actor, licenseId, true);
      if (!license) return null;
      if (input.amountCents != null && input.percent != null) throw new ValidationError("A discount is an amount or a percent");
      quote(100, 1, { amountCents: input.amountCents ?? null, percent: input.percent ?? null });
      const code = input.code.trim().toUpperCase();
      if (!code) throw new ValidationError("A discount code is required");
      if (await repository.discount(license.producerTenantId, licenseId, code)) throw new ValidationError("That code is already in use");
      const row: Discount & { licenseId: string } = {
        id: createId("discount"),
        licenseId,
        code,
        amountCents: input.amountCents ?? null,
        percent: input.percent ?? null,
      };
      await repository.insertDiscount(license.producerTenantId, row);
      return row;
    },
    async createOrder(actor: Actor, licenseId: string, input: { offerId: string; quantity: number; referralCode?: string; discountCode?: string; subtotalCents?: number; totalCents?: number; seatIds?: string[] }) {
      const license = await repository.license(licenseId);
      if (!license || license.status !== "accepted" || !actor.userId) return null;
      if (actor.tenantId && actor.tenantId !== license.producerTenantId && actor.tenantId !== PLATFORM_TENANT_ID) return null;
      const offer = await repository.offer(license.producerTenantId, input.offerId);
      if (!offer || offer.licenseId !== licenseId) return null;
      const orders = await repository.orders(license.producerTenantId, licenseId);
      if (remaining(offer, orders) < input.quantity) throw new ValidationError("Not enough tickets remain");
      const referral = input.referralCode ? await repository.referral(license.producerTenantId, licenseId, input.referralCode.trim().toUpperCase()) : null;
      if (input.referralCode && (!referral || referral.licenseId !== licenseId)) throw new ValidationError("That referral code is not for this production");
      const discount = input.discountCode ? await repository.discount(license.producerTenantId, licenseId, input.discountCode.trim().toUpperCase()) : null;
      if (input.discountCode && !discount) throw new ValidationError("That discount code is not for this production");
      const totals = quote(offer.priceCents, input.quantity, discount);
      const chartSeats = offer.chartId && repository.seats ? await repository.seats(license.producerTenantId, offer.chartId) : [];
      const chosen = claimSeats(offer.chartId, input.quantity, input.seatIds, chartSeats, takenSeatIds(orders));
      const group = chosen.length ? issueToken() : null;
      const order: TicketOrder = {
        id: createId("order"),
        licenseId,
        buyerUserId: actor.userId,
        referralCodeId: referral?.id ?? null,
        discountCodeId: discount?.id ?? null,
        ...totals,
        status: "awaiting_payment",
        reference: "",
        groupTokenHash: group?.hash ?? "",
        groupToken: group?.token,
        tickets: Array.from({ length: input.quantity }, (_, index) => {
          const token = chosen.length ? issueToken() : null;
          return {
            id: createId("ticket"),
            offerId: offer.id,
            status: "issued" as const,
            seatId: chosen[index] ?? null,
            checkInTokenHash: token?.hash ?? "",
            token: token?.token,
          };
        }),
      };
      await repository.insertOrder(license.producerTenantId, order);
      return order;
    },
    async cancel(actor: Actor, orderId: string) {
      if (!actor.tenantId) return null;
      const order = await repository.order(actor.tenantId, orderId);
      if (!order) return null;
      if (order.buyerUserId !== actor.userId) {
        const role = await repository.role(actor.tenantId, actor.userId ?? "");
        if (!ADMIN.has(role ?? "")) throw new TenantScopeError("Only the buyer or a company admin can cancel");
      }
      if (order.status !== "awaiting_payment") throw new ValidationError("Only an unpaid order can be cancelled");
      order.status = "cancelled";
      order.tickets = order.tickets.map((ticket) => ({ ...ticket, status: "void" }));
      await repository.saveOrder(actor.tenantId, order);
      return order;
    },
    async recordPaid(actor: Actor, orderId: string, reference: string) {
      if (!actor.tenantId) return null;
      const role = await repository.role(actor.tenantId, actor.userId ?? "");
      const staff = await options.isStaff(actor);
      if (!staff && !ADMIN.has(role ?? "")) throw new TenantScopeError("Only staff can confirm a Zeffy payment");
      const order = await repository.order(actor.tenantId, orderId);
      if (!order) return null;
      order.status = "paid";
      order.reference = reference;
      await repository.saveOrder(actor.tenantId, order);
      return order;
    },
    async leaderboard(actor: Actor, licenseId: string) {
      const license = await gate(actor, licenseId, false);
      if (!license) return null;
      const orders = await repository.orders(license.producerTenantId, licenseId);
      const owners = new Map((await repository.referrals(license.producerTenantId, licenseId)).map((row) => [row.id, row.userId]));
      const referrals = new Map<string, { userId: string; tickets: number }>();
      for (const order of orders) {
        if (order.status !== "paid" || !order.referralCodeId) continue;
        const userId = owners.get(order.referralCodeId);
        if (!userId) continue;
        const current = referrals.get(userId) ?? { userId, tickets: 0 };
        current.tickets += order.tickets.filter((ticket) => ticket.status === "issued").length;
        referrals.set(userId, current);
      }
      return [...referrals.values()].sort((a, b) => b.tickets - a.tickets);
    },
  };
}

export type TicketService = ReturnType<typeof createTicketService>;
