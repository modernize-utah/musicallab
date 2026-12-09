import { isResponse, requireSession } from "@/server/auth/require-session";
import { getPeopleService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function POST(request: Request) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const body = (await request.json().catch(() => null)) as { token?: string } | null;
  if (!body?.token) return Response.json({ error: "invalid request" }, { status: 400 });
  try {
    const accepted = await getPeopleService().accept(actor, body.token);
    return Response.json({ accepted });
  } catch (error) {
    return httpError(error);
  }
}
