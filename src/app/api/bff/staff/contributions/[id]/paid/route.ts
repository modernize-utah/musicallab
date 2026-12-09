import { getCampaignService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { reference?: string } | null;
  if (!body || typeof body.reference !== "string") {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  const reference = body.reference;
  return scriptRequest(async (actor) => {
    const contribution = await getCampaignService().recordPaid(actor, id, reference);
    return contribution ? Response.json({ contribution }) : Response.json({ error: "Contribution was not found" }, { status: 404 });
  });
}
