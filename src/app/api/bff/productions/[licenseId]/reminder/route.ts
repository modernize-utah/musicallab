import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getAnnouncementService } from "@/server/composition";

const setReminder = z.object({
  remindMinutes: z.number().nullable(),
});

export const PUT = bffRoute({
  body: setReminder,
  notFound: "Production was not found",
  run: async ({ actor, params, body }) => {
    const reminder = await getAnnouncementService().setReminder(actor, params.licenseId, body.remindMinutes);
    return reminder && Response.json(reminder);
  },
});
