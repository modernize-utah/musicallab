import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getAnnouncementService } from "@/server/composition";
import { announcementFields } from "@/server/productions/schemas";

const sendAnnouncement = z.object({
  ...announcementFields,
  preview: z.boolean().optional(),
});

export const POST = bffRoute({
  body: sendAnnouncement,
  notFound: "Production was not found",
  run: async ({ actor, params, body }) => {
    if (body.preview) {
      const preview = await getAnnouncementService().preview(actor, params.licenseId, body.audience);
      return preview && Response.json(preview);
    }
    const result = await getAnnouncementService().send(actor, params.licenseId, { body: body.body, audience: body.audience });
    return result && Response.json(result, { status: 201 });
  },
});
