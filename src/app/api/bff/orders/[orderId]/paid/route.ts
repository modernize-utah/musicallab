import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getTicketService } from "@/server/composition";

const recordPaid = z.object({
  reference: z.string().min(1),
});

export const POST = bffRoute({
  body: recordPaid,
  notFound: "Order was not found",
  run: async ({ actor, params, body }) => {
    const order = await getTicketService().recordPaid(actor, params.orderId, body.reference);
    return order && Response.json({ order });
  },
});
