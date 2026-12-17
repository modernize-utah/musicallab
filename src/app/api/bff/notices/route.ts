import { bffRoute } from "@/server/bff";
import { getAnnouncementService } from "@/server/composition";

export const GET = bffRoute({
  run: async ({ actor }) => Response.json({ notices: await getAnnouncementService().listMine(actor) }),
});
