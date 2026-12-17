import { timingSafeEqual } from "node:crypto";
import type { Actor } from "@/server/auth/actor";
import type { CheckoutResult, PaymentPurpose, ZeffyAdapter } from "@/server/payments/zeffy";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export type PaymentStatus = "unpaid" | "paid" | "cancelled";

export type Payable = {
  purpose: PaymentPurpose;
  localId: string;
  tenantId: string;
  payerUserId: string;
  amountCents: number;
  status: PaymentStatus;
  reference: string;
  producerTenantId?: string;
  versionId?: string;
  scriptCopied?: boolean;
};

export type PaymentReceipt = {
  reference: string;
  purpose: PaymentPurpose;
  localId: string;
  amountCents: number;
  tenantId: string;
};

export type PaymentRepository = {
  load(purpose: PaymentPurpose, localId: string): Promise<Payable | null>;
  findByReference(reference: string): Promise<Payable | null>;
  saveReference(row: Payable, reference: string): Promise<void>;
  eventByReference(reference: string): Promise<PaymentReceipt | null>;
  apply(row: Payable): Promise<PaymentReceipt>;
  listEvents(tenantId: string): Promise<PaymentReceipt[]>;
  companyRole(tenantId: string, userId: string): Promise<string | null>;
};

const COMPANY_ADMIN = new Set(["owner", "producer_admin"]);

function sameSecret(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function returnUrl(origin: string, purpose: PaymentPurpose, localId: string) {
  const url = new URL("/payments/return", origin);
  url.searchParams.set("purpose", purpose);
  url.searchParams.set("localId", localId);
  return url.toString();
}

export function createPaymentService(
  repository: PaymentRepository,
  adapter: ZeffyAdapter,
  options: { isStaff: (actor: Actor) => Promise<boolean>; webhookSecret?: string },
) {
  const webhookSecret = options.webhookSecret ?? process.env.ZEFFY_WEBHOOK_SECRET ?? "";

  async function mayConfirm(actor: Actor, row: Payable) {
    if (await options.isStaff(actor)) return true;
    if (row.purpose !== "ticket_order" || !actor.userId || actor.tenantId !== row.tenantId) return false;
    const role = await repository.companyRole(row.tenantId, actor.userId);
    return COMPANY_ADMIN.has(role ?? "");
  }

  return {
    configured() {
      return adapter.configured;
    },
    webhookAuthorized(header: string | null) {
      return sameSecret(webhookSecret, header ?? "");
    },
    parseWebhook(payload: unknown) {
      return adapter.parseWebhook(payload);
    },
    async startCheckout(actor: Actor, purpose: PaymentPurpose, localId: string, origin: string): Promise<CheckoutResult | null> {
      if (!adapter.configured) throw new ValidationError("Online checkout is unavailable.");
      const row = await repository.load(purpose, localId);
      if (!row) return null;
      if (!actor.userId || actor.userId !== row.payerUserId) throw new TenantScopeError("You can only check out your own payment");
      if (row.status === "paid") throw new ValidationError("That payment is already recorded");
      if (row.status !== "unpaid" || row.amountCents < 1) throw new ValidationError("That payment cannot be checked out");
      const back = returnUrl(origin, purpose, localId);
      if (row.reference) return { url: back, reference: row.reference };
      const checkout = await adapter.createCheckout({ purpose, amountCents: row.amountCents, localId, returnUrl: back });
      await repository.saveReference(row, checkout.reference);
      row.reference = checkout.reference;
      return checkout;
    },
    async status(actor: Actor, purpose: PaymentPurpose, localId: string) {
      const row = await repository.load(purpose, localId);
      if (!row || !actor.userId || actor.userId !== row.payerUserId) return null;
      return { status: row.status === "paid" ? "paid" : "unpaid", amountCents: row.amountCents, reference: row.reference };
    },
    async confirm(reference: string, amountCents: number, expected?: { purpose: PaymentPurpose; localId: string }) {
      const existing = await repository.eventByReference(reference);
      if (existing) {
        if (expected && (existing.purpose !== expected.purpose || existing.localId !== expected.localId)) {
          throw new ValidationError("That payment does not match");
        }
        return existing;
      }
      const row = await repository.findByReference(reference);
      if (!row) return null;
      if (expected && (row.purpose !== expected.purpose || row.localId !== expected.localId)) {
        throw new ValidationError("That payment does not match");
      }
      if (row.amountCents !== amountCents) throw new ValidationError("The amount does not match");
      return repository.apply(row);
    },
    async confirmAsStaff(actor: Actor, reference: string, amountCents: number) {
      const row = await repository.findByReference(reference);
      if (!row) return null;
      if (!(await mayConfirm(actor, row))) throw new TenantScopeError("Only staff can confirm a Zeffy payment");
      return this.confirm(reference, amountCents);
    },
    listEvents(tenantId: string) {
      return repository.listEvents(tenantId);
    },
  };
}

export type PaymentService = ReturnType<typeof createPaymentService>;
