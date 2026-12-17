import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getCampaignService } from "@/server/composition";

const addPackage = z.object({
  name: z.string().optional(),
  priceCents: z.number().optional(),
  inventory: z.number().optional(),
  perks: z
    .array(
      z.object({
        type: z.string().optional(),
        quantity: z.number().optional(),
      }),
    )
    .optional(),
});

export const POST = bffRoute({
  body: addPackage,
  notFound: "Project was not found",
  run: async ({ actor, params, body }) => {
    const created = await getCampaignService().addPackage(actor, params.id, body);
    return created && Response.json({ package: created }, { status: 201 });
  },
});
