import { getCampaignService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return scriptRequest(async (actor) => {
    const campaign = await getCampaignService().getCampaign(actor, id);
    return campaign ? Response.json({ campaign }) : null;
  });
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { story?: string } | null;
  if (!body || typeof body.story !== "string") {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  const story = body.story;
  return scriptRequest(async (actor) => {
    const campaign = await getCampaignService().saveStory(actor, id, story);
    return campaign ? Response.json({ campaign }) : null;
  });
}
