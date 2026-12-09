import { getSongService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function PUT(request: Request, context: { params: Promise<{ id: string; songId: string }> }) {
  const { id, songId } = await context.params;
  const body = (await request.json().catch(() => null)) as { characterIds?: string[]; ensembleIds?: string[] } | null;
  if (!body) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => {
    const singers = await getSongService().setSingers(actor, id, songId, {
      characterIds: body.characterIds ?? [],
      ensembleIds: body.ensembleIds ?? [],
    });
    return singers ? Response.json({ singers }) : null;
  });
}
