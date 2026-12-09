import { getCompanyService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function PATCH(request: Request, context: { params: Promise<{ id: string; characterId: string }> }) {
  const { id, characterId } = await context.params;
  const body = (await request.json().catch(() => null)) as { name?: string; description?: string } | null;
  if (!body) return Response.json({ error: "invalid request" }, { status: 400 });
  return scriptRequest(async (actor) => {
    const character = await getCompanyService().updateCharacter(actor, id, characterId, body);
    return character ? Response.json({ character }) : Response.json({ error: "That record was not found" }, { status: 404 });
  });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string; characterId: string }> }) {
  const { id, characterId } = await context.params;
  return scriptRequest(async (actor) => {
    const character = await getCompanyService().deleteCharacter(actor, id, characterId);
    return character ? new Response(null, { status: 204 }) : Response.json({ error: "That record was not found" }, { status: 404 });
  });
}
