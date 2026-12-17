import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getPlanService } from "@/server/composition";

const NOT_FOUND = "Project was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const plan = await getPlanService().getPlan(actor, params.id);
    return plan && Response.json({ plan });
  },
});

const saveSummary = z.object({ summary: z.string() });

export const PUT = bffRoute({
  body: saveSummary,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const plan = await getPlanService().saveSummary(actor, params.id, body.summary);
    return plan && Response.json({ plan });
  },
});
