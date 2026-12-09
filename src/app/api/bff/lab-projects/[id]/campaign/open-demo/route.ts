import { getCampaignService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return scriptRequest(async (actor) => {
    const campaign = await getCampaignService().openDemoCreation(actor, id);
    return campaign ? Response.json({ campaign }) : null;
  });
}
