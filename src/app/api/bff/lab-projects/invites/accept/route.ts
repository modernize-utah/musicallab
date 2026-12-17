import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getLabProjectService } from "@/server/composition";

const acceptInvite = z.object({ token: z.string().min(1) });

export const POST = bffRoute({
  body: acceptInvite,
  run: async ({ actor, body }) => {
    const result = await getLabProjectService().acceptInvite(actor, body.token);
    return Response.json(result);
  },
});
