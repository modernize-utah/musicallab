import { getCatalogService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";
import type { TermsInput } from "@/server/catalog/catalog-service";

export async function PUT(request: Request, context: { params: Promise<{ id: string; versionId: string }> }) {
  const { id, versionId } = await context.params;
  const body = (await request.json().catch(() => null)) as TermsInput | null;
  return scriptRequest(async (actor) => {
    const terms = await getCatalogService().saveTerms(actor, id, versionId, body ?? {});
    return terms ? Response.json({ terms }) : null;
  });
}
