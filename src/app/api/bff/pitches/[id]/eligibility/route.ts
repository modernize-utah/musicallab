import { isResponse, requireSession } from "@/server/auth/require-session";
import { getPlatformService, getStaffDecisionService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  const { id } = await context.params;
  try {
    await getPlatformService().ensureMember(actor);
    const standing = await getStaffDecisionService().eligibility(actor, id);
    if (!standing) {
      return Response.json({ error: "Pitch was not found" }, { status: 404 });
    }
    return Response.json({ standing });
  } catch (error) {
    return httpError(error);
  }
}
