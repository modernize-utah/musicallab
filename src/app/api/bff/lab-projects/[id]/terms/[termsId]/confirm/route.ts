import { getCatalogService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function POST(_request: Request, context: { params: Promise<{ id: string; termsId: string }> }) {
  const { id, termsId } = await context.params;
  return scriptRequest(async (actor) => {
    const terms = await getCatalogService().confirmTerms(actor, id, termsId);
    return terms ? Response.json({ terms }) : null;
  });
}
