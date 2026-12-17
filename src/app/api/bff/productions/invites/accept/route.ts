import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getPeopleService } from "@/server/composition";

const acceptInvite = z.object({
  token: z.string().min(1),
});

export const POST = bffRoute({
  body: acceptInvite,
  run: async ({ actor, body }) => Response.json({ accepted: await getPeopleService().accept(actor, body.token) }),
});
