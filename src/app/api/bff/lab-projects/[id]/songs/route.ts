import { getSongService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return scriptRequest(async (actor) => {
    const list = await getSongService().list(actor, id);
    return list ? Response.json(list) : null;
  });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { sceneId?: string; title?: string; description?: string } | null;
  if (!body?.sceneId || !body.title) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => {
    const song = await getSongService().create(actor, id, body);
    return song ? Response.json({ song }, { status: 201 }) : null;
  });
}
