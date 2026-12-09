import { isResponse, requireSession } from "@/server/auth/require-session";
import { getChatService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET(_request: Request, context: { params: Promise<{ licenseId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId } = await context.params;
  try {
    const channels = await getChatService().listChannels(actor, licenseId);
    return channels ? Response.json({ channels }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ licenseId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId } = await context.params;
  const body = (await request.json().catch(() => null)) as { kind?: "group" | "dm"; name?: string; memberIds?: string[] } | null;
  if (!body?.kind || !body.memberIds) return Response.json({ error: "invalid request" }, { status: 400 });
  try {
    const channel = body.kind === "dm"
      ? await getChatService().openDm(actor, licenseId, body.memberIds[0] ?? "")
      : await getChatService().createGroup(actor, licenseId, { name: body.name ?? "", memberIds: body.memberIds });
    return channel ? Response.json({ channel }, { status: 201 }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
