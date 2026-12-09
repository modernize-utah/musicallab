import { getSongService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function POST(request: Request, context: { params: Promise<{ id: string; songId: string }> }) {
  const { id, songId } = await context.params;
  const body = (await request.json().catch(() => null)) as { sceneId?: string } | null;
  if (!body?.sceneId) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => {
    const song = await getSongService().move(actor, id, songId, body.sceneId ?? "");
    return song ? Response.json({ song }) : null;
  });
}
