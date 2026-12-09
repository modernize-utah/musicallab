import { isResponse, requireSession } from "@/server/auth/require-session";
import { getChatService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET(_request: Request, context: { params: Promise<{ channelId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { channelId } = await context.params;
  try {
    const messages = await getChatService().listMessages(actor, channelId);
    return messages ? Response.json({ messages }) : Response.json({ error: "Channel was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ channelId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { channelId } = await context.params;
  const body = (await request.json().catch(() => null)) as { body?: string } | null;
  if (!body?.body) return Response.json({ error: "invalid request" }, { status: 400 });
  try {
    const message = await getChatService().post(actor, channelId, body.body);
    return message ? Response.json({ message }, { status: 201 }) : Response.json({ error: "Channel was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
