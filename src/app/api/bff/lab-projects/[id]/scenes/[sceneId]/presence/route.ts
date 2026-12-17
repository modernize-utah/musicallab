import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getScriptService } from "@/server/composition";

const setPresence = z.object({
  characterIds: z.array(z.string()).default([]),
  ensembleIds: z.array(z.string()).default([]),
  locationIds: z.array(z.string()).default([]),
});

export const PUT = bffRoute({
  body: setPresence,
  notFound: "Project was not found",
  run: async ({ actor, params, body }) => {
    const presence = await getScriptService().setPresence(actor, params.id, params.sceneId, body);
    return presence && Response.json({ presence });
  },
});
