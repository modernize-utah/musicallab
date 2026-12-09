import { isResponse, requireSession } from "@/server/auth/require-session";
import { getLabProjectService, getPlatformService, getStaffDecisionService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  const { id } = await context.params;
  try {
    await getPlatformService().requireStaff(actor);
    const pitch = await getStaffDecisionService().getForStaff(actor, id);
    if (!pitch) {
      return Response.json({ error: "Pitch was not found" }, { status: 404 });
    }
    const labProjectId = await getLabProjectService().projectIdForPitch(actor, id);
    return Response.json({ pitch, labProjectId });
  } catch (error) {
    return httpError(error);
  }
}
