import { isResponse, requireSession } from "@/server/auth/require-session";
import { getAuditionService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function POST(request: Request, context: { params: Promise<{ applicationId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { applicationId } = await context.params;
  const body = (await request.json().catch(() => null)) as { body?: string } | null;
  if (!body?.body) return Response.json({ error: "invalid request" }, { status: 400 });
  try {
    const note = await getAuditionService().addNote(actor, applicationId, body.body);
    return note ? Response.json({ note }, { status: 201 }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
