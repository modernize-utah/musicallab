import { Hono } from "hono";
import { apiErrorHandler } from "@/server/api/hono-helpers";
import type { Actor } from "@/server/auth/actor";
import { registerPaymentRoutes, registerPublicPaymentRoutes } from "@/server/api/payment-routes";
import { createPaymentService, type Payable, type PaymentReceipt, type PaymentRepository } from "@/server/payments/payment-service";
import { parseZeffyWebhook, type ZeffyAdapter } from "@/server/payments/zeffy";

const buyer: Actor = { tenantId: null, userId: "user_buyer", email: null, method: "session" };
const staff: Actor = { tenantId: "tenant_musical_lab", userId: "user_staff", email: null, method: "session" };

function appFor(actor: Actor) {
  const rows: Payable[] = [
    {
      purpose: "ticket_order",
      localId: "order_1",
      tenantId: "tenant_school",
      payerUserId: "user_buyer",
      amountCents: 1800,
      status: "unpaid",
      reference: "",
    },
    {
      purpose: "license_fee",
      localId: "lic_1",
      tenantId: "tenant_musical_lab",
      payerUserId: "user_buyer",
      amountCents: 2500,
      status: "unpaid",
      reference: "",
      scriptCopied: false,
    },
  ];
  const events: PaymentReceipt[] = [];
  let copies = 0;
  const repository: PaymentRepository = {
    load: async (purpose, localId) => rows.find((row) => row.purpose === purpose && row.localId === localId) ?? null,
    findByReference: async (reference) => rows.find((row) => row.reference === reference) ?? null,
    saveReference: async (row, reference) => {
      row.reference = reference;
    },
    eventByReference: async (reference) => events.find((event) => event.reference === reference) ?? null,
    apply: async (row) => {
      const existing = events.find((event) => event.reference === row.reference);
      if (existing) return existing;
      if (row.purpose === "license_fee" && !row.scriptCopied) {
        row.scriptCopied = true;
        copies += 1;
      }
      row.status = "paid";
      const receipt: PaymentReceipt = {
        reference: row.reference,
        purpose: row.purpose,
        localId: row.localId,
        amountCents: row.amountCents,
        tenantId: row.tenantId,
      };
      events.push(receipt);
      return receipt;
    },
    listEvents: async () => events,
    companyRole: async () => null,
  };
  const adapter: ZeffyAdapter = {
    configured: true,
    async createCheckout(input) {
      return { url: input.returnUrl, reference: `zeffy_${input.purpose}_${input.localId}` };
    },
    parseWebhook: parseZeffyWebhook,
  };
  const payments = createPaymentService(repository, adapter, { isStaff: async (current) => current.userId === "user_staff", webhookSecret: "secret" });
  const app = new Hono<{ Variables: { actor: Actor } }>();
  app.onError(apiErrorHandler);
  registerPublicPaymentRoutes(app, payments);
  app.use("*", async (c, next) => {
    c.set("actor", actor);
    await next();
  });
  registerPaymentRoutes(app, payments);
  return { app, rows, copies: () => copies };
}

describe("payment routes", () => {
  it("rejects a webhook with the wrong secret and a mismatched amount, then pays once", async () => {
    const { app, rows } = appFor(buyer);
    const started = await app.request("/payments/checkout", {
      method: "POST",
      body: JSON.stringify({ purpose: "ticket_order", localId: "order_1" }),
    });
    expect(started.status).toBe(200);
    const checkout = (await started.json()) as { url: string; reference: string };
    expect(checkout.url).not.toContain("paid=");
    expect(rows[0].status).toBe("unpaid");

    const denied = await app.request("/payments/zeffy/webhook", {
      method: "POST",
      headers: { "x-zeffy-webhook-secret": "nope" },
      body: JSON.stringify({ reference: checkout.reference, purpose: "ticket_order", localId: "order_1", amountCents: 1800 }),
    });
    expect(denied.status).toBe(401);
    expect(rows[0].status).toBe("unpaid");

    const mismatch = await app.request("/payments/zeffy/webhook", {
      method: "POST",
      headers: { "x-zeffy-webhook-secret": "secret" },
      body: JSON.stringify({ reference: checkout.reference, purpose: "ticket_order", localId: "order_1", amountCents: 1 }),
    });
    expect(mismatch.status).toBe(400);
    expect(rows[0].status).toBe("unpaid");

    const paid = await app.request("/payments/zeffy/webhook", {
      method: "POST",
      headers: { "x-zeffy-webhook-secret": "secret" },
      body: JSON.stringify({ reference: checkout.reference, purpose: "ticket_order", localId: "order_1", amountCents: 1800 }),
    });
    expect(paid.status).toBe(200);
    expect(rows[0].status).toBe("paid");

    const replay = await app.request("/payments/zeffy/webhook", {
      method: "POST",
      headers: { "x-zeffy-webhook-secret": "secret" },
      body: JSON.stringify({ reference: checkout.reference, purpose: "ticket_order", localId: "order_1", amountCents: 1800 }),
    });
    expect(replay.status).toBe(200);
    expect(rows.filter((row) => row.status === "paid")).toHaveLength(1);

    const buyerConfirm = await app.request("/payments/confirm", {
      method: "POST",
      body: JSON.stringify({ reference: checkout.reference, amountCents: 1800 }),
    });
    expect(buyerConfirm.status).toBe(403);
  });

  it("copies a final license only after confirm", async () => {
    const buyerApp = appFor(buyer);
    const started = await buyerApp.app.request("/payments/checkout", {
      method: "POST",
      body: JSON.stringify({ purpose: "license_fee", localId: "lic_1" }),
    });
    const checkout = (await started.json()) as { reference: string };
    expect(buyerApp.copies()).toBe(0);
    const staffApp = appFor(staff);
    staffApp.rows[1] = buyerApp.rows[1];
    const confirmed = await staffApp.app.request("/payments/confirm", {
      method: "POST",
      body: JSON.stringify({ reference: checkout.reference, amountCents: 2500 }),
    });
    expect(confirmed.status).toBe(200);
    expect(staffApp.copies()).toBe(1);
    const again = await staffApp.app.request("/payments/confirm", {
      method: "POST",
      body: JSON.stringify({ reference: checkout.reference, amountCents: 2500 }),
    });
    expect(again.status).toBe(200);
    expect(staffApp.copies()).toBe(1);
  });
});
