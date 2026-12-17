import { bffRoute } from "@/server/bff";
import { getVersionService } from "@/server/composition";

export const GET = bffRoute({
  notFound: "Project was not found",
  run: async ({ actor, params }) => {
    const version = await getVersionService().getVersion(actor, params.id, params.versionId);
    return version && Response.json({ version });
  },
});
