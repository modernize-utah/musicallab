import { z } from "zod";
import { ValidationError } from "@/server/tenancy/errors";

export const PAYMENT_PURPOSES = ["contribution", "ticket_order", "license_fee"] as const;
export type PaymentPurpose = (typeof PAYMENT_PURPOSES)[number];

export type CheckoutInput = {
  purpose: PaymentPurpose;
  amountCents: number;
  localId: string;
  returnUrl: string;
};

export type CheckoutResult = { url: string; reference: string };

export type WebhookPayment = {
  reference: string;
  purpose: PaymentPurpose;
  localId: string;
  amountCents: number;
};

export type ZeffyAdapter = {
  configured: boolean;
  createCheckout(input: CheckoutInput): Promise<CheckoutResult>;
  parseWebhook(payload: unknown): WebhookPayment;
};

const webhookPayload = z.object({
  reference: z.string().min(1),
  purpose: z.enum(PAYMENT_PURPOSES),
  localId: z.string().min(1),
  amountCents: z.number().int().nonnegative(),
});

export function parseZeffyWebhook(payload: unknown): WebhookPayment {
  const parsed = webhookPayload.safeParse(payload);
  if (!parsed.success) throw new ValidationError("Zeffy webhook could not be read");
  return parsed.data;
}

// Zeffy's current HTTP API is not confirmed. This function is the only place that will call it.
export async function requestZeffyCheckout(_input: CheckoutInput, _apiKey: string): Promise<CheckoutResult> {
  throw new ValidationError("Online checkout is unavailable.");
}

export function createZeffyAdapter(env: NodeJS.ProcessEnv = process.env): ZeffyAdapter {
  const fake = env.ZEFFY_FAKE === "1";
  const configured = fake || Boolean(env.ZEFFY_API_KEY);
  return {
    configured,
    async createCheckout(input) {
      if (!configured) throw new ValidationError("Online checkout is unavailable.");
      if (fake || !env.ZEFFY_API_KEY) {
        return { url: input.returnUrl, reference: `zeffy_${input.purpose}_${input.localId}` };
      }
      return requestZeffyCheckout(input, env.ZEFFY_API_KEY);
    },
    parseWebhook: parseZeffyWebhook,
  };
}
