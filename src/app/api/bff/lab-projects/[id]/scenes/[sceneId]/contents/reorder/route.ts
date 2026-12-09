import { getScriptService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function POST(request: Request, context: { params: Promise<{ id: string; sceneId: string }> }) {
  const { id, sceneId } = await context.params;
  const body = (await request.json().catch(() => null)) as { ids?: string[] } | null;
  if (!body?.ids) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => {
    const contents = await getScriptService().reorderContents(actor, id, sceneId, body.ids ?? []);
    return contents ? Response.json({ contents }) : null;
  });
}
