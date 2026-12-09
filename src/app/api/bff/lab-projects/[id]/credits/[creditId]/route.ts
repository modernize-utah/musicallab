import { getCreditService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function PATCH(request: Request, context: { params: Promise<{ id: string; creditId: string }> }) {
  const { id, creditId } = await context.params;
  const body = (await request.json().catch(() => null)) as { kind?: string; name?: string; detail?: string } | null;
  if (!body) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => {
    const credit = await getCreditService().update(actor, id, creditId, body);
    return credit ? Response.json({ credit }) : Response.json({ error: "Credit was not found" }, { status: 404 });
  });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string; creditId: string }> }) {
  const { id, creditId } = await context.params;
  return scriptRequest(async (actor) => {
    const credit = await getCreditService().remove(actor, id, creditId);
    return credit ? new Response(null, { status: 204 }) : Response.json({ error: "Credit was not found" }, { status: 404 });
  });
}
