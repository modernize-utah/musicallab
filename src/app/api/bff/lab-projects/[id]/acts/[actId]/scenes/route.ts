import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getScriptService } from "@/server/composition";

const NOT_FOUND = "Project was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const scenes = await getScriptService().listScenes(actor, params.id, params.actId);
    return scenes && Response.json({ scenes });
  },
});

const createScene = z.object({ title: z.string().optional() }).default({});

export const POST = bffRoute({
  body: createScene,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const scene = await getScriptService().createScene(actor, params.id, params.actId, body);
    return scene && Response.json({ scene }, { status: 201 });
  },
});
