import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getPaymentService } from "@/server/composition";

const confirmPayment = z.object({
  reference: z.string().min(1),
  amountCents: z.number(),
});

export const POST = bffRoute({
  body: confirmPayment,
  notFound: "Payment was not found",
  run: async ({ actor, body }) => {
    const payment = await getPaymentService().confirmAsStaff(actor, body.reference, body.amountCents);
    return payment && Response.json({ payment });
  },
});
