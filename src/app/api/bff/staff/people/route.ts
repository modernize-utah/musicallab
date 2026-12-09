import { isResponse, requireSession } from "@/server/auth/require-session";
import { getLabProjectService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET() {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  try {
    const people = await getLabProjectService().listStaff(actor);
    return Response.json({ people });
  } catch (error) {
    return httpError(error);
  }
}
