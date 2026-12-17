import { z } from "zod";
import { requestOrigin } from "@/lib/checkout";
import { bffRoute } from "@/server/bff";
import { getPaymentService } from "@/server/composition";
import { PAYMENT_PURPOSES } from "@/server/payments/zeffy";

const startCheckout = z.object({
  purpose: z.enum(PAYMENT_PURPOSES),
  localId: z.string().min(1),
});

export const POST = bffRoute({
  body: startCheckout,
  notFound: "Payment was not found",
  run: async ({ actor, body, request }) => {
    const checkout = await getPaymentService().startCheckout(actor, body.purpose, body.localId, requestOrigin(request));
    return checkout && Response.json(checkout);
  },
});
