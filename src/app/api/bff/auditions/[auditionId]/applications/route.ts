import { z } from "zod";
import { bffRoute, invalidRequest, readUploadForm } from "@/server/bff";
import { uploadAuditionVideo } from "@/server/files/blob-store";
import { getAuditionService } from "@/server/composition";
import { createId } from "@/server/ids";
import { ValidationError } from "@/lib/errors";

const NOT_FOUND = "Production was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const applications = await getAuditionService().listApplications(actor, params.auditionId);
    return applications && Response.json({ applications });
  },
});

const answers = z.array(z.object({ questionId: z.string(), body: z.string() }));

const apply = z.object({
  answers,
  videoPathname: z.string().optional(),
});

function parseAnswers(raw: string | null) {
  try {
    return answers.safeParse(JSON.parse(raw ?? "[]"));
  } catch {
    return answers.safeParse(undefined);
  }
}

export const POST = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params, request }) => {
    const { auditionId } = params;
    const auditions = getAuditionService();
    const form = await readUploadForm(request);
    if (form) {
      const parsed = parseAnswers(form.text("answers"));
      if (!parsed.success) return invalidRequest(parsed.error.issues);
      const preview = await auditions.readAudition(actor, auditionId);
      if (!preview) return null;
      const applicationId = createId("apply");
      const file = form.file("video");
      let videoPathname = "";
      if (file && file.size > 0) {
        if (!preview.audition.videoAllowed) throw new ValidationError("This audition does not accept video");
        videoPathname = await uploadAuditionVideo(actor.tenantId ?? "", preview.audition.licenseId, applicationId, file);
      }
      const application = await auditions.apply(actor, auditionId, { applicationId, answers: parsed.data, videoPathname });
      return application && Response.json({ application }, { status: 201 });
    }
    const parsed = apply.safeParse(await request.json().catch(() => undefined));
    if (!parsed.success) return invalidRequest(parsed.error.issues);
    const application = await auditions.apply(actor, auditionId, parsed.data);
    return application && Response.json({ application }, { status: 201 });
  },
});
