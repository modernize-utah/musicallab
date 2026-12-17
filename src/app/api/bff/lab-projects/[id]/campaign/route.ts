import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getCampaignService } from "@/server/composition";

const NOT_FOUND = "Project was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const campaign = await getCampaignService().getCampaign(actor, params.id);
    return campaign && Response.json({ campaign });
  },
});

const saveStory = z.object({ story: z.string() });

export const PUT = bffRoute({
  body: saveStory,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const campaign = await getCampaignService().saveStory(actor, params.id, body.story);
    return campaign && Response.json({ campaign });
  },
});
