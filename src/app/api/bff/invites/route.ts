import { isResponse, requireSession } from "@/server/auth/require-session";
import { getCommunityService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function POST(request: Request) {
  const actor = await requireSession({ tenant: true });
  if (isResponse(actor)) {
    return actor;
  }
  const body = (await request.json().catch(() => null)) as { email?: string; role?: string; token?: string } | null;
  try {
    if (body?.token) {
      const accepted = await getCommunityService().acceptInvite(actor, body.token);
      return Response.json(accepted);
    }
    if (!body?.email || !body.role) {
      return Response.json({ error: "invalid request" }, { status: 400 });
    }
    const invite = await getCommunityService().invite(actor, { email: body.email, role: body.role });
    return Response.json(invite, { status: 201 });
  } catch (error) {
    return httpError(error);
  }
}
