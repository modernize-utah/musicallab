import { getScriptService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { ids?: string[] } | null;
  if (!body?.ids) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => {
    const acts = await getScriptService().reorderActs(actor, id, body.ids ?? []);
    return acts ? Response.json({ acts }) : null;
  });
}
