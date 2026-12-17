import { bffRoute } from "@/server/bff";
import { getScriptDeliveryService } from "@/server/composition";

export const GET = bffRoute({
  notFound: "Production was not found",
  run: async ({ actor, params }) => {
    const scene = await getScriptDeliveryService().readScene(actor, params.licenseId, params.sceneId);
    return scene && Response.json({ scene });
  },
});
