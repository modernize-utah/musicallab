import { getVersionService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function GET(_request: Request, context: { params: Promise<{ id: string; versionId: string }> }) {
  const { id, versionId } = await context.params;
  return scriptRequest(async (actor) => {
    const version = await getVersionService().getVersion(actor, id, versionId);
    return version ? Response.json({ version }) : null;
  });
}
