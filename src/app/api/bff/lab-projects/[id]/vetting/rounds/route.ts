import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getVettingService } from "@/server/composition";

const startRound = z
  .object({
    audience: z.string().optional(),
    snapshot: z.boolean().optional(),
  })
  .default({});

export const POST = bffRoute({
  body: startRound,
  notFound: "Project was not found",
  run: async ({ actor, params, body }) => {
    const vetting = await getVettingService().startRound(actor, params.id, body);
    return vetting && Response.json({ vetting }, { status: 201 });
  },
});
