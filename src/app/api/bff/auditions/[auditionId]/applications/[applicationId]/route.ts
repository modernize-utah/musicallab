import { bffRoute } from "@/server/bff";
import { getAuditionService } from "@/server/composition";

export const GET = bffRoute({
  notFound: "Production was not found",
  run: async ({ actor, params }) => {
    const application = await getAuditionService().readApplication(actor, params.applicationId);
    return application && Response.json({ application });
  },
});
