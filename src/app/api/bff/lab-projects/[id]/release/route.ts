import { bffRoute } from "@/server/bff";
import { getReleaseService } from "@/server/composition";

export const POST = bffRoute({
  notFound: "Project was not found",
  run: async ({ actor, params }) => {
    const release = await getReleaseService().release(actor, params.id);
    return release && Response.json({ release });
  },
});
