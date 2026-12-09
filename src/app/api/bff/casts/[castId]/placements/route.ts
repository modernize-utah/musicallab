import { isResponse, requireSession } from "@/server/auth/require-session";
import { getAuditionService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function POST(request: Request, context: { params: Promise<{ castId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { castId } = await context.params;
  const body = (await request.json().catch(() => null)) as { userId?: string; characterId?: string; understudy?: boolean } | null;
  if (!body?.userId || !body.characterId || typeof body.understudy !== "boolean") {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    const placement = await getAuditionService().place(actor, castId, {
      userId: body.userId,
      characterId: body.characterId,
      understudy: body.understudy,
    });
    return placement ? Response.json({ placement }, { status: 201 }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}