import { bffRoute } from "@/server/bff";
import { getVersionService } from "@/server/composition";

export const GET = bffRoute({
  notFound: "Project was not found",
  run: async ({ actor, params }) => {
    const revisions = await getVersionService().listSceneRevisions(actor, params.id, params.sceneId);
    return revisions && Response.json({ revisions });
  },
});
