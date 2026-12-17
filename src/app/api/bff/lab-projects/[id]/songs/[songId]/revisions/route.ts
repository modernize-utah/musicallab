import { bffRoute } from "@/server/bff";
import { getVersionService } from "@/server/composition";

export const GET = bffRoute({
  notFound: "Project was not found",
  run: async ({ actor, params }) => {
    const revisions = await getVersionService().listSongRevisions(actor, params.id, params.songId);
    return revisions && Response.json({ revisions });
  },
});
