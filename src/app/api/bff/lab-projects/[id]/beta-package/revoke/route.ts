import { bffRoute } from "@/server/bff";
import { getBetaService } from "@/server/composition";

export const POST = bffRoute({
  notFound: "Project was not found",
  run: async ({ actor, params }) => {
    const beta = await getBetaService().revoke(actor, params.id);
    return beta && Response.json({ beta });
  },
});
