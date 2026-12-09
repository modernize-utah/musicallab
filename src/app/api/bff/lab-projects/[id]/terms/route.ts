import { getCatalogService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return scriptRequest(async (actor) => {
    const desk = await getCatalogService().desk(actor, id);
    return desk ? Response.json({ desk }) : null;
  });
}
