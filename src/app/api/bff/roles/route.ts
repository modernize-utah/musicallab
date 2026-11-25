import { isResponse, requireSession } from "@/server/auth/require-session";
import { getCommunityService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function POST(request: Request) {
  const actor = await requireSession({ tenant: true });
  if (isResponse(actor)) {
    return actor;
  }
  const body = (await request.json().catch(() => null)) as {
    userId?: string;
    role?: string;
    organizationId?: string | null;
  } | null;
  if (!body?.userId || !body.role) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    await getCommunityService().assignRole(actor, {
      userId: body.userId,
      role: body.role,
      organizationId: body.organizationId,
    });
    return Response.json({ ok: true });
  } catch (error) {
    return httpError(error);
  }
}
