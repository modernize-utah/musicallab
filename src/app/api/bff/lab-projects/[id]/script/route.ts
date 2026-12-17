import { bffRoute } from "@/server/bff";
import { getScriptService } from "@/server/composition";

export const GET = bffRoute({
  notFound: "Project was not found",
  run: async ({ actor, params }) => {
    const script = await getScriptService().tree(actor, params.id);
    return script && Response.json({ script });
  },
});
