import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getPlatformService, getStaffDecisionService } from "@/server/composition";

const decision = z.object({
  score: z.number(),
  decision: z.enum(["greenlit", "rejected"]),
  tosCompliant: z.boolean(),
  comment: z.string().optional(),
});

export const PUT = bffRoute({
  body: decision,
  run: async ({ actor, params, body }) => {
    await getPlatformService().requireStaff(actor);
    const pitch = await getStaffDecisionService().save(actor, params.id, body);
    return Response.json({ pitch });
  },
});
