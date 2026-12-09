import { isResponse, requireSession } from "@/server/auth/require-session";
import { getAuditionService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function POST(request: Request, context: { params: Promise<{ licenseId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    title?: string;
    opensAt?: string;
    closesAt?: string;
    videoAllowed?: boolean;
    questions?: Array<{ prompt: string; required: boolean }>;
  } | null;
  if (!body?.title || !body.opensAt || !body.closesAt || typeof body.videoAllowed !== "boolean" || !body.questions) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    const audition = await getAuditionService().publish(actor, licenseId, {
      title: body.title,
      opensAt: body.opensAt,
      closesAt: body.closesAt,
      videoAllowed: body.videoAllowed,
      questions: body.questions,
    });
    return audition ? Response.json({ audition }, { status: 201 }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
