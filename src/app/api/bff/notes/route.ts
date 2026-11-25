import { requireSession, isResponse } from "@/server/auth/require-session";
import { getNotesService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET() {
  const actor = await requireSession({ tenant: true });
  if (isResponse(actor)) {
    return actor;
  }
  return Response.json({ notes: await getNotesService().list(actor) });
}

export async function POST(request: Request) {
  const actor = await requireSession({ tenant: true });
  if (isResponse(actor)) {
    return actor;
  }
  const body = (await request.json().catch(() => null)) as { title?: string; body?: string } | null;
  if (!body || typeof body.title !== "string") {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    const note = await getNotesService().create(actor, {
      title: body.title,
      body: typeof body.body === "string" ? body.body : "",
    });
    return Response.json({ note }, { status: 201 });
  } catch (error) {
    return httpError(error);
  }
}
