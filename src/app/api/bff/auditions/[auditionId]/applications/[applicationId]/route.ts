import { isResponse, requireSession } from "@/server/auth/require-session";
import { getAuditionService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET(_request: Request, context: { params: Promise<{ applicationId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { applicationId } = await context.params;
  try {
    const application = await getAuditionService().readApplication(actor, applicationId);
    return application ? Response.json({ application }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
