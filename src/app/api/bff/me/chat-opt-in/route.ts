import { isResponse, requireSession } from "@/server/auth/require-session";
import { getChatService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function PUT(request: Request) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const body = (await request.json().catch(() => null)) as { enabled?: boolean } | null;
  if (typeof body?.enabled !== "boolean") return Response.json({ error: "invalid request" }, { status: 400 });
  try {
    return Response.json(await getChatService().setChatOptIn(actor, body.enabled));
  } catch (error) {
    return httpError(error);
  }
}
