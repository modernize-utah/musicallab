import { isResponse, requireSession } from "@/server/auth/require-session";
import { getMessageService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET() {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  try {
    return Response.json({ messages: await getMessageService().inbox(actor) });
  } catch (error) {
    return httpError(error);
  }
}

export async function POST(request: Request) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  const body = (await request.json().catch(() => null)) as { recipientId?: string } | null;
  if (!body?.recipientId) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    await getMessageService().markRead(actor, body.recipientId);
    return Response.json({ ok: true });
  } catch (error) {
    return httpError(error);
  }
}
