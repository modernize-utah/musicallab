import { isResponse, requireSession } from "@/server/auth/require-session";
import { getPlatformService, getRatingService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  const body = (await request.json().catch(() => null)) as { score?: number } | null;
  if (!body || typeof body.score !== "number") {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  const { id } = await context.params;
  try {
    await getPlatformService().ensureMember(actor);
    const summary = await getRatingService().rate(actor, id, body.score);
    return Response.json({ summary });
  } catch (error) {
    return httpError(error);
  }
}
