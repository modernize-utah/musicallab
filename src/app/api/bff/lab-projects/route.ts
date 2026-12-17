import { bffRoute } from "@/server/bff";
import { getLabProjectService } from "@/server/composition";

export const GET = bffRoute({
  run: async ({ actor }) => {
    const projects = await getLabProjectService().list(actor);
    return Response.json({ projects });
  },
});
