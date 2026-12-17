import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getCampaignService } from "@/server/composition";

const pledge = z.object({
  packageId: z.string().min(1),
});

export const POST = bffRoute({
  body: pledge,
  notFound: "Campaign was not found",
  run: async ({ actor, params, body }) => {
    const contribution = await getCampaignService().pledge(actor, params.slug, body.packageId);
    return contribution && Response.json({ contribution }, { status: 201 });
  },
});
