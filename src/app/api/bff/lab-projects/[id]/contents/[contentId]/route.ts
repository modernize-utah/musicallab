import { getScriptService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function PATCH(request: Request, context: { params: Promise<{ id: string; contentId: string }> }) {
  const { id, contentId } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { kind?: string; body?: string; position?: number };
  return scriptRequest(async (actor) => {
    const content = await getScriptService().updateContent(actor, id, contentId, body);
    return content ? Response.json({ content }) : null;
  });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string; contentId: string }> }) {
  const { id, contentId } = await context.params;
  return scriptRequest(async (actor) => {
    const content = await getScriptService().deleteContent(actor, id, contentId);
    return content ? new Response(null, { status: 204 }) : null;
  });
}
