import { getScriptService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function PUT(request: Request, context: { params: Promise<{ id: string; sceneId: string }> }) {
  const { id, sceneId } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    characterIds?: string[];
    ensembleIds?: string[];
    locationIds?: string[];
  } | null;
  if (!body) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => {
    const presence = await getScriptService().setPresence(actor, id, sceneId, {
      characterIds: body.characterIds ?? [],
      ensembleIds: body.ensembleIds ?? [],
      locationIds: body.locationIds ?? [],
    });
    return presence ? Response.json({ presence }) : null;
  });
}
