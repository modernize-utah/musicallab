import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getPlanService } from "@/server/composition";

const addNeed = z.object({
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

export const POST = bffRoute({
  body: addNeed,
  notFound: "Project was not found",
  run: async ({ actor, params, body }) => {
    const need = await getPlanService().addNeed(actor, params.id, body);
    return need && Response.json({ need }, { status: 201 });
  },
});
