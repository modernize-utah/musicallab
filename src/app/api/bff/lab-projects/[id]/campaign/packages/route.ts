import { getCampaignService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    name?: string;
    priceCents?: number;
    inventory?: number;
    perks?: Array<{ type?: string; quantity?: number }>;
  } | null;
  if (!body) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => {
    const created = await getCampaignService().addPackage(actor, id, body);
    return created ? Response.json({ package: created }, { status: 201 }) : null;
  });
}
