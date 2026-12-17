import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getPlanService } from "@/server/composition";

const addMilestone = z.object({
  title: z.string().optional(),
  kind: z.string().optional(),
  targetOn: z.string().nullish(),
});

export const POST = bffRoute({
  body: addMilestone,
  notFound: "Project was not found",
  run: async ({ actor, params, body }) => {
    const milestone = await getPlanService().addMilestone(actor, params.id, body);
    return milestone && Response.json({ milestone }, { status: 201 });
  },
});
