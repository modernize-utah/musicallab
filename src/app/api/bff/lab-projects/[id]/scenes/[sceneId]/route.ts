import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getScriptService } from "@/server/composition";

const NOT_FOUND = "Project was not found";

const updateScene = z.object({ title: z.string().optional() }).default({});

export const PATCH = bffRoute({
  body: updateScene,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const scene = await getScriptService().updateScene(actor, params.id, params.sceneId, body);
    return scene && Response.json({ scene });
  },
});

export const DELETE = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const scene = await getScriptService().deleteScene(actor, params.id, params.sceneId);
    return scene && new Response(null, { status: 204 });
  },
});
