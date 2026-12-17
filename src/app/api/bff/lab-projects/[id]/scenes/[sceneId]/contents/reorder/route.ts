import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getScriptService } from "@/server/composition";

const reorderContents = z.object({ ids: z.array(z.string()) });

export const POST = bffRoute({
  body: reorderContents,
  notFound: "Project was not found",
  run: async ({ actor, params, body }) => {
    const contents = await getScriptService().reorderContents(actor, params.id, params.sceneId, body.ids);
    return contents && Response.json({ contents });
  },
});
