import { isResponse, requireSession } from "@/server/auth/require-session";
import { getPeopleService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function PUT(request: Request) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const body = (await request.json().catch(() => null)) as { vocalRange?: string; training?: string; interests?: string } | null;
  if (!body || typeof body.vocalRange !== "string" || typeof body.training !== "string" || typeof body.interests !== "string") {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    const profile = { vocalRange: body.vocalRange, training: body.training, interests: body.interests };
    await getPeopleService().updateProfile(actor, profile);
    return Response.json({ profile });
  } catch (error) {
    return httpError(error);
  }
}
