import { isResponse, requireSession } from "@/server/auth/require-session";
import { getPeopleService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function POST(request: Request, context: { params: Promise<{ licenseId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId } = await context.params;
  const body = (await request.json().catch(() => null)) as { email?: string; positions?: string[] } | null;
  if (!body?.email || !body.positions) return Response.json({ error: "invalid request" }, { status: 400 });
  try {
    const invite = await getPeopleService().invite(actor, licenseId, { email: body.email, positions: body.positions });
    return invite ? Response.json({ invite }, { status: 201 }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
