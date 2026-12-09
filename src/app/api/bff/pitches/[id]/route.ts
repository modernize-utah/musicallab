import { isResponse, requireSession } from "@/server/auth/require-session";
import { getPitchService, getPlatformService, getRatingService } from "@/server/composition";
import { httpError } from "@/server/http";
import type { PitchText } from "@/server/pitches/pitch-service";

async function actorOrResponse() {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  try {
    await getPlatformService().ensureMember(actor);
  } catch (error) {
    return httpError(error);
  }
  return actor;
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await actorOrResponse();
  if (isResponse(actor)) {
    return actor;
  }
  const { id } = await context.params;
  try {
    const pitch = await getPitchService().get(actor, id);
    if (!pitch) {
      return Response.json({ error: "Pitch was not found" }, { status: 404 });
    }
    const rating = pitch.status === "published" ? await getRatingService().summary(id, actor.userId) : null;
    return Response.json({ pitch, rating });
  } catch (error) {
    return httpError(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await actorOrResponse();
  if (isResponse(actor)) {
    return actor;
  }
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as PitchText | null;
  if (!body) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    const pitch = await getPitchService().update(actor, id, body);
    return Response.json({ pitch });
  } catch (error) {
    return httpError(error);
  }
}
