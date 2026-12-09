import { isResponse, requireSession } from "@/server/auth/require-session";
import { getPeopleService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function POST(request: Request, context: { params: Promise<{ licenseId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId } = await context.params;
  const body = (await request.json().catch(() => null)) as { kind?: "parent" | "guardian" | "sibling"; fromUserId?: string; toUserId?: string } | null;
  if (!body?.kind || !body.fromUserId || !body.toUserId) return Response.json({ error: "invalid request" }, { status: 400 });
  try {
    const relationship = await getPeopleService().link(actor, licenseId, {
      kind: body.kind,
      fromUserId: body.fromUserId,
      toUserId: body.toUserId,
    });
    return relationship ? Response.json({ relationship }, { status: 201 }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
