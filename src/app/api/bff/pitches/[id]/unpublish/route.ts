import { isResponse, requireSession } from "@/server/auth/require-session";
import { getPitchService, getPlatformService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  const { id } = await context.params;
  try {
    await getPlatformService().ensureMember(actor);
    const pitch = await getPitchService().unpublish(actor, id);
    return Response.json({ pitch });
  } catch (error) {
    return httpError(error);
  }
}
