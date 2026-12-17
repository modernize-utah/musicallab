import { bffRoute } from "@/server/bff";
import { getCatalogService } from "@/server/composition";

export const GET = bffRoute({
  notFound: "Project was not found",
  run: async ({ actor, params }) => {
    const desk = await getCatalogService().desk(actor, params.id);
    return desk && Response.json({ desk });
  },
});
