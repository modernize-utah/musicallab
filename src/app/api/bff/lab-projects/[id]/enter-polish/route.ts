import { bffRoute } from "@/server/bff";
import { getReleaseService } from "@/server/composition";

export const POST = bffRoute({
  notFound: "Project was not found",
  run: async ({ actor, params }) => {
    const project = await getReleaseService().enterPolish(actor, params.id);
    return project && Response.json({ project });
  },
});
