import { isResponse, requireSession } from "@/server/auth/require-session";
import { getLabProjectService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { email?: string; role?: string } | null;
  if (!body?.email || !body.role) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    const invite = await getLabProjectService().invite(actor, id, body.email, body.role);
    if (!invite) {
      return Response.json({ error: "Project was not found" }, { status: 404 });
    }
    return Response.json({ invite }, { status: 201 });
  } catch (error) {
    return httpError(error);
  }
}
