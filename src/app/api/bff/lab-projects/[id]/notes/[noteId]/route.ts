import { getNoteService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function PATCH(request: Request, context: { params: Promise<{ id: string; noteId: string }> }) {
  const { id, noteId } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { body?: string };
  return scriptRequest(async (actor) => {
    const note = await getNoteService().updateNote(actor, id, noteId, body);
    return note ? Response.json({ note }) : null;
  });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string; noteId: string }> }) {
  const { id, noteId } = await context.params;
  return scriptRequest(async (actor) => {
    const note = await getNoteService().deleteNote(actor, id, noteId);
    return note ? new Response(null, { status: 204 }) : null;
  });
}
