import { getPlanService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return scriptRequest(async (actor) => {
    const plan = await getPlanService().getPlan(actor, id);
    return plan ? Response.json({ plan }) : null;
  });
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { summary?: string } | null;
  if (!body || typeof body.summary !== "string") {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => {
    const plan = await getPlanService().saveSummary(actor, id, body.summary ?? "");
    return plan ? Response.json({ plan }) : null;
  });
}
