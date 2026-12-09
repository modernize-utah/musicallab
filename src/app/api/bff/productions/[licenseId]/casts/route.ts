import { isResponse, requireSession } from "@/server/auth/require-session";
import { getAuditionService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET(_request: Request, context: { params: Promise<{ licenseId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId } = await context.params;
  try {
    const board = await getAuditionService().board(actor, licenseId);
    return board ? Response.json(board) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ licenseId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId } = await context.params;
  const body = (await request.json().catch(() => null)) as { name?: string } | null;
  if (!body?.name) return Response.json({ error: "invalid request" }, { status: 400 });
  try {
    const cast = await getAuditionService().createCast(actor, licenseId, { name: body.name });
    return cast ? Response.json({ cast }, { status: 201 }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
