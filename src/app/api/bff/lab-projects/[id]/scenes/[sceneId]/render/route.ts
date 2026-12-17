import { bffRoute } from "@/server/bff";
import { getScriptService } from "@/server/composition";

export const GET = bffRoute({
  notFound: "Project was not found",
  run: async ({ actor, params }) => {
    const rendered = await getScriptService().renderScene(actor, params.id, params.sceneId);
    return rendered && Response.json(rendered);
  },
});
