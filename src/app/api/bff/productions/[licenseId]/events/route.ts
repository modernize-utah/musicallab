import { isResponse, requireSession } from "@/server/auth/require-session";
import { getScheduleService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET(_request: Request, context: { params: Promise<{ licenseId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId } = await context.params;
  try {
    const board = await getScheduleService().list(actor, licenseId);
    return board ? Response.json(board) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ licenseId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    kind?: string;
    title?: string;
    startsAt?: string;
    endsAt?: string;
    location?: string;
    sceneId?: string | null;
    songId?: string | null;
  } | null;
  if (!body?.kind || !body.title || !body.startsAt || !body.endsAt) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    const event = await getScheduleService().create(actor, licenseId, {
      kind: body.kind,
      title: body.title,
      startsAt: body.startsAt,
      endsAt: body.endsAt,
      location: body.location,
      sceneId: body.sceneId,
      songId: body.songId,
    });
    return event ? Response.json({ event }, { status: 201 }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
