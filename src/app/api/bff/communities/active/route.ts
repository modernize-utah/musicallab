import { isResponse, requireSession } from "@/server/auth/require-session";
import { getCommunityService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function POST(request: Request) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  const body = (await request.json().catch(() => null)) as { tenantId?: string } | null;
  if (!body?.tenantId) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    await getCommunityService().switchTo(actor, body.tenantId);
    return Response.json({ ok: true });
  } catch (error) {
    return httpError(error);
  }
}
