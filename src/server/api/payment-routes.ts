import { Hono } from "hono";
import { requestOrigin } from "@/lib/checkout";
import { z } from "zod";
import type { PaymentService } from "@/server/payments/payment-service";
import { PAYMENT_PURPOSES } from "@/server/payments/zeffy";
import { type ApiEnv } from "@/server/api/hono-helpers";

export function registerPublicPaymentRoutes(app: Hono<ApiEnv>, payments: PaymentService) {
  app.post("/payments/zeffy/webhook", async (c) => {
    if (!payments.webhookAuthorized(c.req.header("x-zeffy-webhook-secret") ?? null)) {
      return c.json({ error: "unauthorized" }, 401);
    }
    const event = payments.parseWebhook(await c.req.json().catch(() => null));
    const payment = await payments.confirm(event.reference, event.amountCents, { purpose: event.purpose, localId: event.localId });
    return payment ? c.json({ payment }) : c.json({ error: "Payment was not found" }, 404);
  });
}

export function registerPaymentRoutes(app: Hono<ApiEnv>, payments: PaymentService) {
  app.post("/payments/checkout", async (c) => {
    const parsed = z.object({ purpose: z.enum(PAYMENT_PURPOSES), localId: z.string().min(1) }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    const checkout = await payments.startCheckout(c.get("actor"), parsed.data.purpose, parsed.data.localId, requestOrigin(c.req.raw));
    return checkout ? c.json(checkout) : c.json({ error: "Payment was not found" }, 404);
  });

  app.post("/payments/confirm", async (c) => {
    const parsed = z.object({ reference: z.string().min(1), amountCents: z.number().int().nonnegative() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    const payment = await payments.confirmAsStaff(c.get("actor"), parsed.data.reference, parsed.data.amountCents);
    return payment ? c.json({ payment }) : c.json({ error: "Payment was not found" }, 404);
  });
}
