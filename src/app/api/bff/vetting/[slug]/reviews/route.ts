import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getVettingService } from "@/server/composition";

const review = z.object({
  targetType: z.string().optional(),
  songId: z.string().nullish(),
  score: z.number().nullish(),
  body: z.string().optional(),
});

export const POST = bffRoute({
  body: review,
  notFound: "Project was not found",
  run: async ({ actor, params, body }) => {
    const projectId = await getVettingService().idForSlug(params.slug);
    if (!projectId) return null;
    const vetting = await getVettingService().review(actor, projectId, body);
    return vetting && Response.json({ vetting }, { status: 201 });
  },
});
