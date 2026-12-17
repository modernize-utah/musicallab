import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getVettingService } from "@/server/composition";

const approve = z
  .object({
    targetType: z.string().optional(),
    songId: z.string().nullish(),
  })
  .default({});

export const POST = bffRoute({
  body: approve,
  notFound: "Project was not found",
  run: async ({ actor, params, body }) => {
    const vetting = await getVettingService().approve(actor, params.id, body);
    return vetting && Response.json({ vetting });
  },
});
