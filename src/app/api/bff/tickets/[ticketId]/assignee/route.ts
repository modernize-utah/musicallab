import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getSeatingService } from "@/server/composition";

const assignTicket = z.object({
  name: z.string().min(1),
  email: z.string().optional(),
});

export const POST = bffRoute({
  body: assignTicket,
  notFound: "Ticket was not found",
  run: async ({ actor, params, body }) => {
    const assigned = await getSeatingService().assignTicket(actor, params.ticketId, body);
    return assigned && Response.json(assigned);
  },
});
