import { getCreditService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return scriptRequest(async (actor) => {
    const credits = await getCreditService().list(actor, id);
    return credits ? Response.json({ credits }) : null;
  });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { kind?: string; name?: string; detail?: string } | null;
  if (!body?.kind || !body.name) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => {
    const credit = await getCreditService().create(actor, id, body);
    return credit ? Response.json({ credit }, { status: 201 }) : null;
  });
}
