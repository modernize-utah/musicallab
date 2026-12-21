import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getSeatingService } from "@/server/composition";

const preview = z.object({
  token: z.string().min(1),
  mode: z.enum(["ticket", "group"]),
});

export const POST = bffRoute({
  body: preview,
  notFound: "Ticket was not found",
  run: async ({ actor, body }) => {
    const result = await getSeatingService().previewCheckIn(actor, body.token, body.mode);
    return result && Response.json(result);
  },
});
