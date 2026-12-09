import { isResponse, requireSession } from "@/server/auth/require-session";
import { getPitchService, getPlatformService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string; materialId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  const { id, materialId } = await context.params;
  try {
    await getPlatformService().ensureMember(actor);
    const pitch = await getPitchService().removeMaterial(actor, id, materialId);
    return Response.json({ pitch });
  } catch (error) {
    return httpError(error);
  }
}
