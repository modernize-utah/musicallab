import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getVettingService } from "@/server/composition";

const setRule = z.object({
  targetType: z.string().optional(),
  songId: z.string().nullish(),
  minReviews: z.number().optional(),
  minScore: z.number().nullish(),
  requireComment: z.boolean().optional(),
});

export const PUT = bffRoute({
  body: setRule,
  notFound: "Project was not found",
  run: async ({ actor, params, body }) => {
    const vetting = await getVettingService().setRule(actor, params.id, body);
    return vetting && Response.json({ vetting });
  },
});
