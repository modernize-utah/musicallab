import { isResponse, requireSession } from "@/server/auth/require-session";
import { getAnnouncementService } from "@/server/composition";
import { httpError } from "@/server/http";
import type { Audience } from "@/server/productions/announcement-service";

export async function POST(request: Request, context: { params: Promise<{ licenseId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId } = await context.params;
  const body = (await request.json().catch(() => null)) as { body?: string; audience?: Audience; preview?: boolean } | null;
  if (!body?.body || !body.audience) return Response.json({ error: "invalid request" }, { status: 400 });
  try {
    if (body.preview) {
      const preview = await getAnnouncementService().preview(actor, licenseId, body.audience);
      return preview ? Response.json(preview) : Response.json({ error: "Production was not found" }, { status: 404 });
    }
    const result = await getAnnouncementService().send(actor, licenseId, { body: body.body, audience: body.audience });
    return result ? Response.json(result, { status: 201 }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
