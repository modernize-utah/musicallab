import { isResponse, requireSession } from "@/server/auth/require-session";
import { getLabProjectService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { projectManagerUserId?: string } | null;
  if (!body?.projectManagerUserId) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    const project = await getLabProjectService().sponsor(actor, id, body.projectManagerUserId);
    return Response.json({ project }, { status: 201 });
  } catch (error) {
    return httpError(error);
  }
}
