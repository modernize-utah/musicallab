import { bffRoute } from "@/server/bff";
import { getCatalogService } from "@/server/composition";

export const POST = bffRoute({
  notFound: "Project was not found",
  run: async ({ actor, params }) => {
    const terms = await getCatalogService().confirmTerms(actor, params.id, params.termsId);
    return terms && Response.json({ terms });
  },
});
