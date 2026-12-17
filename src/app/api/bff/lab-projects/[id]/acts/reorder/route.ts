import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getScriptService } from "@/server/composition";

const reorderActs = z.object({ ids: z.array(z.string()) });

export const POST = bffRoute({
  body: reorderActs,
  notFound: "Project was not found",
  run: async ({ actor, params, body }) => {
    const acts = await getScriptService().reorderActs(actor, params.id, body.ids);
    return acts && Response.json({ acts });
  },
});
