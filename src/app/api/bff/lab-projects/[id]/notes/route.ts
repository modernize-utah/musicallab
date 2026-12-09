import { getNoteService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const url = new URL(request.url);
  return scriptRequest(async (actor) => {
    const list = await getNoteService().listNotes(actor, id, {
      targetType: url.searchParams.get("targetType") ?? undefined,
      targetId: url.searchParams.get("targetId") ?? undefined,
    });
    return list ? Response.json(list) : null;
  });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { targetType?: string; targetId?: string; body?: string } | null;
  if (!body?.targetType || !body.targetId) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => {
    const note = await getNoteService().createNote(actor, id, body);
    return note ? Response.json({ note }, { status: 201 }) : null;
  });
}
