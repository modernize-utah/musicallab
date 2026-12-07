import { isResponse, requireSession } from "@/server/auth/require-session";
import { getPlatformService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET() {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  try {
    const membership = await getPlatformService().ensureMember(actor);
    return Response.json(membership);
  } catch (error) {
    return httpError(error);
  }
}
