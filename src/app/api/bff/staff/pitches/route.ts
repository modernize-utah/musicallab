import { bffRoute } from "@/server/bff";
import { getPlatformService, getStaffDecisionService } from "@/server/composition";

export const GET = bffRoute({
  run: async ({ actor }) => {
    await getPlatformService().requireStaff(actor);
    return Response.json({ pitches: await getStaffDecisionService().listQueue(actor) });
  },
});
