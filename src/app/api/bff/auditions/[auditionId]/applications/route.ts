import { isResponse, requireSession } from "@/server/auth/require-session";
import { createId } from "@/server/db/scoped";
import { uploadAuditionVideo } from "@/server/files/blob-store";
import { getAuditionService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET(_request: Request, context: { params: Promise<{ auditionId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { auditionId } = await context.params;
  try {
    const applications = await getAuditionService().listApplications(actor, auditionId);
    return applications ? Response.json({ applications }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ auditionId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { auditionId } = await context.params;
  const contentType = request.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const answers = JSON.parse(String(form.get("answers") ?? "[]")) as Array<{ questionId: string; body: string }>;
      const file = form.get("video");
      const preview = await getAuditionService().readAudition(actor, auditionId);
      if (!preview) return Response.json({ error: "Production was not found" }, { status: 404 });
      const applicationId = createId("apply");
      let videoPathname = "";
      if (file instanceof File && file.size > 0) {
        if (!preview.audition.videoAllowed) return Response.json({ error: "This audition does not accept video" }, { status: 400 });
        videoPathname = await uploadAuditionVideo(actor.tenantId ?? "", preview.audition.licenseId, applicationId, file);
      }
      const application = await getAuditionService().apply(actor, auditionId, { applicationId, answers, videoPathname });
      return application ? Response.json({ application }, { status: 201 }) : Response.json({ error: "Production was not found" }, { status: 404 });
    }
    const body = (await request.json().catch(() => null)) as { answers?: Array<{ questionId: string; body: string }>; videoPathname?: string } | null;
    if (!body?.answers) return Response.json({ error: "invalid request" }, { status: 400 });
    const application = await getAuditionService().apply(actor, auditionId, { answers: body.answers, videoPathname: body.videoPathname });
    return application ? Response.json({ application }, { status: 201 }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
