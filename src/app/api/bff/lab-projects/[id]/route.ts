import { bffRoute } from "@/server/bff";
import { getLabProjectService } from "@/server/composition";

export const GET = bffRoute({
  notFound: "Project was not found",
  run: async ({ actor, params }) => {
    const project = await getLabProjectService().get(actor, params.id);
    return project && Response.json({ project });
  },
});
