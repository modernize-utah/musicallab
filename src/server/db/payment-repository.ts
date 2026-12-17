import { getPrisma } from "@/server/db/client";
import { copyLicenseIfMissing } from "@/server/db/license-repository";
import { withScope, type ScopedClient } from "@/server/db/scoped";
import { versionRepository } from "@/server/db/version-repository";
import type { Payable, PaymentReceipt, PaymentRepository, PaymentStatus } from "@/server/payments/payment-service";
import type { PaymentPurpose } from "@/server/payments/zeffy";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { ValidationError } from "@/server/tenancy/errors";
import { createId } from "@/server/ids";
import { text } from "@/server/db/row";

function cents(value: unknown) {
  return typeof value === "number" ? value : 0;
}

function paymentStatus(status: string): PaymentStatus {
  if (status === "paid" || status === "accepted") return "paid";
  if (status === "void" || status === "cancelled") return "cancelled";
  return "unpaid";
}

function receiptFrom(row: Record<string, unknown>): PaymentReceipt {
  const purpose = text(row.purpose);
  return {
    reference: text(row.reference),
    purpose: purpose === "contribution" || purpose === "license_fee" ? purpose : "ticket_order",
    localId: text(row.localId),
    amountCents: cents(row.amountCents),
    tenantId: text(row.tenantId),
  };
}

function payableFrom(purpose: PaymentPurpose, row: Record<string, unknown>): Payable {
  const payer = purpose === "license_fee" ? text(row.acceptedBy) : text(row.userId || row.buyerUserId);
  return {
    purpose,
    localId: text(row.id),
    tenantId: purpose === "license_fee" ? PLATFORM_TENANT_ID : text(row.tenantId),
    payerUserId: payer,
    amountCents: purpose === "ticket_order" ? cents(row.totalCents) : cents(row.amountCents),
    status: paymentStatus(text(row.status)),
    reference: text(row.zeffyReference),
    producerTenantId: purpose === "license_fee" ? text(row.producerTenantId) : undefined,
    versionId: purpose === "license_fee" ? text(row.versionId) : undefined,
  };
}

export function paymentRepository(): PaymentRepository {
  return {
    async load(purpose, localId) {
      return withScope({ type: "payment", key: "id", value: localId }, async (db) => {
        if (purpose === "contribution") {
          const row = await db.labContribution.findFirst({ where: { id: localId } });
          return row ? payableFrom(purpose, row) : null;
        }
        if (purpose === "license_fee") {
          const row = await db.labLicense.findFirst({ where: { id: localId } });
          return row ? payableFrom(purpose, row) : null;
        }
        const row = await db.prodOrder.findFirst({ where: { id: localId } });
        return row ? payableFrom(purpose, row) : null;
      });
    },
    async findByReference(reference) {
      if (!reference) return null;
      return withScope({ type: "payment", key: "reference", value: reference }, async (db) => {
        const contribution = await db.labContribution.findFirst({ where: { zeffyReference: reference } });
        if (contribution) return payableFrom("contribution", contribution);
        const license = await db.labLicense.findFirst({ where: { zeffyReference: reference } });
        if (license) return payableFrom("license_fee", license);
        const order = await db.prodOrder.findFirst({ where: { zeffyReference: reference } });
        return order ? payableFrom("ticket_order", order) : null;
      });
    },
    async saveReference(row, reference) {
      await withScope({ type: "tenant", tenantId: row.tenantId }, async (db) => {
        const data = { zeffyReference: reference };
        if (row.purpose === "contribution") await db.labContribution.updateMany({ where: { id: row.localId }, data });
        else if (row.purpose === "license_fee") await db.labLicense.updateMany({ where: { id: row.localId }, data });
        else await db.prodOrder.updateMany({ where: { id: row.localId }, data });
      });
    },
    async eventByReference(reference) {
      if (!reference) return null;
      return withScope({ type: "payment", key: "reference", value: reference }, async (db) => {
        const row = await db.paymentEvent.findFirst({ where: { reference } });
        return row ? receiptFrom(row) : null;
      });
    },
    async apply(row) {
      const head = row.purpose === "license_fee" && row.versionId ? (await versionRepository().read(row.versionId))?.head ?? null : null;
      return getPrisma().$transaction(async (tx) => {
        const db = tx as unknown as ScopedClient;
        await db.$executeRaw`SELECT set_config('app.zeffy_reference', ${row.reference}, true)`;
        await db.$executeRaw`SELECT set_config('app.payment_local_id', ${""}, true)`;
        await db.$executeRaw`SELECT set_config('app.tenant_id', ${""}, true)`;
        const existing = await db.paymentEvent.findFirst({ where: { reference: row.reference } });
        if (existing) return receiptFrom(existing);
        if (row.purpose === "license_fee") {
          if (!row.producerTenantId) throw new ValidationError("That version has no snapshot");
          await db.$executeRaw`SELECT set_config('app.tenant_id', ${row.producerTenantId}, true)`;
          const copied = await db.prodScene.findFirst({ where: { licenseId: row.localId } });
          if (!copied) {
            if (!head) throw new ValidationError("That version has no snapshot");
            await copyLicenseIfMissing(db as never, { id: row.localId, producerTenantId: row.producerTenantId }, head);
          }
          await db.$executeRaw`SELECT set_config('app.tenant_id', ${PLATFORM_TENANT_ID}, true)`;
          await db.labLicense.updateMany({ where: { id: row.localId }, data: { status: "accepted", zeffyReference: row.reference } });
        } else if (row.purpose === "contribution") {
          await db.$executeRaw`SELECT set_config('app.tenant_id', ${row.tenantId}, true)`;
          await db.labContribution.updateMany({ where: { id: row.localId }, data: { status: "paid" } });
        } else {
          await db.$executeRaw`SELECT set_config('app.tenant_id', ${row.tenantId}, true)`;
          await db.prodOrder.updateMany({ where: { id: row.localId }, data: { status: "paid" } });
        }
        await db.$executeRaw`SELECT set_config('app.tenant_id', ${row.tenantId}, true)`;
        const created = await db.paymentEvent.create({
          data: {
            id: createId("pay"),
            tenantId: row.tenantId,
            provider: "zeffy",
            reference: row.reference,
            purpose: row.purpose,
            localId: row.localId,
            amountCents: row.amountCents,
          },
        });
        return receiptFrom(created);
      }, { maxWait: 15_000, timeout: 30_000 });
    },
    async listEvents(tenantId) {
      return withScope({ type: "tenant", tenantId }, async (db) => {
        const rows = await db.paymentEvent.findMany({});
        return rows.map((row) => receiptFrom(row));
      });
    },
    async companyRole(tenantId, userId) {
      return withScope({ type: "tenant", tenantId }, async (db) => {
        const row = await db.membership.findFirst({ where: { userId } });
        return row ? text(row.role) : null;
      });
    },
  };
}
