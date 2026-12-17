import { bffRoute } from "@/server/bff";
import { getPitchService } from "@/server/composition";

export const DELETE = bffRoute({
  run: async ({ actor, params }) => {
    const pitch = await getPitchService().removeMaterial(actor, params.id, params.materialId);
    return Response.json({ pitch });
  },
});
