import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getCampaignService } from "@/server/composition";

const recordPaid = z.object({
  reference: z.string(),
});

export const POST = bffRoute({
  body: recordPaid,
  notFound: "Contribution was not found",
  run: async ({ actor, params, body }) => {
    const contribution = await getCampaignService().recordPaid(actor, params.id, body.reference);
    return contribution && Response.json({ contribution });
  },
});
