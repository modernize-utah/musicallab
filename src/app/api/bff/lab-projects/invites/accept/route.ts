import { isResponse, requireSession } from "@/server/auth/require-session";
import { getLabProjectService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function POST(request: Request) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  const body = (await request.json().catch(() => null)) as { token?: string } | null;
  if (!body?.token) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    const result = await getLabProjectService().acceptInvite(actor, body.token);
    return Response.json(result);
  } catch (error) {
    return httpError(error);
  }
}
