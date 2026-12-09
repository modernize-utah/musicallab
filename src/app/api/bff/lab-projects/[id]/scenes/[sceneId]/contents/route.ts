import { getScriptService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function GET(_request: Request, context: { params: Promise<{ id: string; sceneId: string }> }) {
  const { id, sceneId } = await context.params;
  return scriptRequest(async (actor) => {
    const contents = await getScriptService().listContents(actor, id, sceneId);
    return contents ? Response.json({ contents }) : null;
  });
}

export async function POST(request: Request, context: { params: Promise<{ id: string; sceneId: string }> }) {
  const { id, sceneId } = await context.params;
  const body = (await request.json().catch(() => null)) as { kind?: string; body?: string; position?: number } | null;
  if (!body?.kind) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => {
    const content = await getScriptService().createContent(actor, id, sceneId, body);
    return content ? Response.json({ content }, { status: 201 }) : null;
  });
}
