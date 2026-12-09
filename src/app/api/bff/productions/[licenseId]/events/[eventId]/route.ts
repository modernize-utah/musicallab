import { isResponse, requireSession } from "@/server/auth/require-session";
import { getScheduleService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function PATCH(request: Request, context: { params: Promise<{ licenseId: string; eventId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId, eventId } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    kind?: string;
    title?: string;
    startsAt?: string;
    endsAt?: string;
    location?: string;
  } | null;
  if (!body?.kind || !body.title || !body.startsAt || !body.endsAt) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    const event = await getScheduleService().update(actor, licenseId, eventId, body as { kind: string; title: string; startsAt: string; endsAt: string; location?: string });
    return event ? Response.json({ event }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ licenseId: string; eventId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId, eventId } = await context.params;
  try {
    const removed = await getScheduleService().remove(actor, licenseId, eventId);
    return removed ? Response.json({ removed: true }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
