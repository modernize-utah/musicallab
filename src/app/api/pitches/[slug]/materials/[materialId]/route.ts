import { getPitchService } from "@/server/composition";
import { pitchFileResponse } from "@/server/files/pitch-file-response";

export async function GET(_request: Request, context: { params: Promise<{ slug: string; materialId: string }> }) {
  const { slug, materialId } = await context.params;
  const file = await getPitchService().readPublicMaterialFile(slug, materialId);
  if (!file) return Response.json({ error: "Material was not found" }, { status: 404 });
  return pitchFileResponse(file);
}
