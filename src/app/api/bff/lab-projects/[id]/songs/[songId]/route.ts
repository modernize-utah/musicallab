import { getSongService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function PATCH(request: Request, context: { params: Promise<{ id: string; songId: string }> }) {
  const { id, songId } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { title?: string; description?: string };
  return scriptRequest(async (actor) => {
    const song = await getSongService().update(actor, id, songId, body);
    return song ? Response.json({ song }) : null;
  });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string; songId: string }> }) {
  const { id, songId } = await context.params;
  return scriptRequest(async (actor) => {
    const song = await getSongService().remove(actor, id, songId);
    return song ? new Response(null, { status: 204 }) : null;
  });
}
