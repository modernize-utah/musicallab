import { isResponse, requireSession } from "@/server/auth/require-session";
import { getLabProjectService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  const { id } = await context.params;
  try {
    const project = await getLabProjectService().get(actor, id);
    if (!project) {
      return Response.json({ error: "Project was not found" }, { status: 404 });
    }
    return Response.json({ project });
  } catch (error) {
    return httpError(error);
  }
}
