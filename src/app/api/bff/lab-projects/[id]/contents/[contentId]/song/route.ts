import { getSongService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function POST(request: Request, context: { params: Promise<{ id: string; contentId: string }> }) {
  const { id, contentId } = await context.params;
  const body = (await request.json().catch(() => null)) as { songId?: string | null } | null;
  if (!body || !("songId" in body)) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => {
    const content = await getSongService().linkContent(actor, id, contentId, body.songId ?? null);
    return content ? Response.json({ content }) : null;
  });
}
