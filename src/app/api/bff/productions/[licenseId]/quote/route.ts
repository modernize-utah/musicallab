import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getTicketService } from "@/server/composition";

const previewOrder = z.object({
  offerId: z.string().min(1),
  quantity: z.number(),
  discountCode: z.string().optional(),
});

export const POST = bffRoute({
  body: previewOrder,
  notFound: "Production was not found",
  run: async ({ actor, params, body }) => {
    const totals = await getTicketService().preview(actor, params.licenseId, body);
    return totals && Response.json({ totals });
  },
});
