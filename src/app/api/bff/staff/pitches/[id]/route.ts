import { bffRoute } from "@/server/bff";
import { getLabProjectService, getPlatformService, getStaffDecisionService } from "@/server/composition";

export const GET = bffRoute({
  notFound: "Pitch was not found",
  run: async ({ actor, params }) => {
    await getPlatformService().requireStaff(actor);
    const pitch = await getStaffDecisionService().getForStaff(actor, params.id);
    if (!pitch) return null;
    const labProjectId = await getLabProjectService().projectIdForPitch(actor, params.id);
    return Response.json({ pitch, labProjectId });
  },
});
