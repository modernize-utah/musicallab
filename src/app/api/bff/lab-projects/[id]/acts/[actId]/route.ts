import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getScriptService } from "@/server/composition";

const NOT_FOUND = "Project was not found";

const updateAct = z.object({ title: z.string().optional() }).default({});

export const PATCH = bffRoute({
  body: updateAct,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const act = await getScriptService().updateAct(actor, params.id, params.actId, body);
    return act && Response.json({ act });
  },
});

export const DELETE = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const act = await getScriptService().deleteAct(actor, params.id, params.actId);
    return act && new Response(null, { status: 204 });
  },
});
