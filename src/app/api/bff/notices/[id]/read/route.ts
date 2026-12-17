import { bffRoute } from "@/server/bff";
import { getAnnouncementService } from "@/server/composition";

export const POST = bffRoute({
  notFound: "Notice was not found",
  run: async ({ actor, params }) => {
    const read = await getAnnouncementService().markRead(actor, params.id);
    return read ? Response.json({ read: true }) : null;
  },
});
