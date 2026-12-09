import { getVersionService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function GET(_request: Request, context: { params: Promise<{ id: string; songId: string }> }) {
  const { id, songId } = await context.params;
  return scriptRequest(async (actor) => {
    const revisions = await getVersionService().listSongRevisions(actor, id, songId);
    return revisions ? Response.json({ revisions }) : null;
  });
}