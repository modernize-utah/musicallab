import { bffRoute } from "@/server/bff";
import { getCampaignService } from "@/server/composition";

export const POST = bffRoute({
  notFound: "Project was not found",
  run: async ({ actor, params }) => {
    const campaign = await getCampaignService().confirmProviders(actor, params.id);
    return campaign && Response.json({ campaign });
  },
});
