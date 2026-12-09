import { getCatalogService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { publicAvailable?: boolean } | null;
  return scriptRequest(async (actor) => {
    const result = await getCatalogService().setPublic(actor, id, body?.publicAvailable === true);
    return result ? Response.json(result) : null;
  });
}
