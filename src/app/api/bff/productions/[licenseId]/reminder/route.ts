import { isResponse, requireSession } from "@/server/auth/require-session";
import { getAnnouncementService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function PUT(request: Request, context: { params: Promise<{ licenseId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId } = await context.params;
  const body = (await request.json().catch(() => null)) as { remindMinutes?: number | null } | null;
  if (!body || (body.remindMinutes !== null && typeof body.remindMinutes !== "number")) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    const reminder = await getAnnouncementService().setReminder(actor, licenseId, body.remindMinutes ?? null);
    return reminder ? Response.json(reminder) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
