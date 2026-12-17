import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getPlatformService, getRatingService } from "@/server/composition";

export const GET = bffRoute({
  run: async ({ actor }) => {
    await getPlatformService().requireStaff(actor);
    return Response.json(await getRatingService().getThresholds(actor));
  },
});

const thresholds = z.object({
  minRatings: z.number(),
  minAverage: z.number(),
});

export const PUT = bffRoute({
  body: thresholds,
  run: async ({ actor, body }) => {
    await getPlatformService().requireStaff(actor);
    return Response.json({ thresholds: await getRatingService().updateThresholds(actor, body) });
  },
});
