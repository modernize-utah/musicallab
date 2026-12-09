import { getCampaignService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const body = (await request.json().catch(() => null)) as { packageId?: string } | null;
  if (!body?.packageId) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => {
    const contribution = await getCampaignService().pledge(actor, slug, body.packageId ?? "");
    return contribution ? Response.json({ contribution }, { status: 201 }) : Response.json({ error: "Campaign was not found" }, { status: 404 });
  });
}
