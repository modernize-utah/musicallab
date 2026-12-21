import { bffRoute } from "@/server/bff";
import { getPitchService } from "@/server/composition";
import { pitchFileResponse } from "@/server/files/pitch-file-response";

export const GET = bffRoute({
  notFound: "Material was not found",
  run: async ({ actor, params }) => {
    const file = await getPitchService().readMaterialFile(actor, params.id, params.materialId);
    if (!file) return null;
    return pitchFileResponse(file);
  },
});

export const DELETE = bffRoute({
  run: async ({ actor, params }) => {
    const pitch = await getPitchService().removeMaterial(actor, params.id, params.materialId);
    return Response.json({ pitch });
  },
});
