import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getTicketService } from "@/server/composition";

const createOrder = z.object({
  offerId: z.string().min(1),
  quantity: z.number(),
  referralCode: z.string().optional(),
  discountCode: z.string().optional(),
  seatIds: z.array(z.string()).optional(),
});

export const POST = bffRoute({
  body: createOrder,
  notFound: "Production was not found",
  run: async ({ actor, params, body }) => {
    const order = await getTicketService().createOrder(actor, params.licenseId, body);
    return order && Response.json({ order }, { status: 201 });
  },
});
