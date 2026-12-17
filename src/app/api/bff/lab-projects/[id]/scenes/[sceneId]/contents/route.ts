import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getScriptService } from "@/server/composition";

const NOT_FOUND = "Project was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const contents = await getScriptService().listContents(actor, params.id, params.sceneId);
    return contents && Response.json({ contents });
  },
});

const createContent = z.object({
  kind: z.string().min(1),
  body: z.string().optional(),
  position: z.number().optional(),
});

export const POST = bffRoute({
  body: createContent,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const content = await getScriptService().createContent(actor, params.id, params.sceneId, body);
    return content && Response.json({ content }, { status: 201 });
  },
});
