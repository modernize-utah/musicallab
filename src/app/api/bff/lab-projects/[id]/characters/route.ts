import { getCompanyService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return scriptRequest(async (actor) => {
    const characters = await getCompanyService().listCharacters(actor, id);
    return characters ? Response.json({ characters }) : null;
  });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { name?: string; description?: string } | null;
  if (!body?.name) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => {
    const character = await getCompanyService().createCharacter(actor, id, body);
    return character ? Response.json({ character }, { status: 201 }) : null;
  });
}
