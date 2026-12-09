import { isResponse, requireSession } from "@/server/auth/require-session";
import { getPlatformService, getStaffDecisionService } from "@/server/composition";
import { httpError } from "@/server/http";

async function staffOrResponse() {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  try {
    await getPlatformService().requireStaff(actor);
  } catch (error) {
    return httpError(error);
  }
  return actor;
}

export async function GET() {
  const actor = await staffOrResponse();
  if (isResponse(actor)) {
    return actor;
  }
  try {
    return Response.json({ pitches: await getStaffDecisionService().listQueue(actor) });
  } catch (error) {
    return httpError(error);
  }
}
