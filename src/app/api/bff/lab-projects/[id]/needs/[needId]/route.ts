import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getPlanService } from "@/server/composition";

const NOT_FOUND = "Project was not found";

const updateNeed = z.object({
  category: z.string().optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  fulfillment: z.string().optional(),
  quantity: z.number().optional(),
  unit: z.string().optional(),
  rateCents: z.number().optional(),
  countsAsCash: z.boolean().optional(),
  providerUserId: z.string().nullish(),
});

export const PATCH = bffRoute({
  body: updateNeed,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const need = await getPlanService().updateNeed(actor, params.id, params.needId, body);
    return need && Response.json({ need });
  },
});

export const DELETE = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const need = await getPlanService().deleteNeed(actor, params.id, params.needId);
    return need && new Response(null, { status: 204 });
  },
});
