import { isResponse, requireSession } from "@/server/auth/require-session";
import { getPitchService, getPlatformService } from "@/server/composition";
import { httpError } from "@/server/http";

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

export async function GET() {
  const actor = await actorOrResponse();
  if (isResponse(actor)) {
    return actor;
  }
  try {
    return Response.json({ pitches: await getPitchService().list(actor) });
  } catch (error) {
    return httpError(error);
  }
}

export async function POST(request: Request) {
  const actor = await actorOrResponse();
  if (isResponse(actor)) {
    return actor;
  }
  const body = (await request.json().catch(() => null)) as { title?: string } | null;
  if (!body || typeof body.title !== "string") {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    const pitch = await getPitchService().create(actor, { title: body.title });
    return Response.json({ pitch }, { status: 201 });
  } catch (error) {
    return httpError(error);
  }
}
