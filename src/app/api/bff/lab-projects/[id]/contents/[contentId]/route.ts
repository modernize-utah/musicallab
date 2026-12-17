import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getScriptService } from "@/server/composition";

const NOT_FOUND = "Project was not found";

const updateContent = z
  .object({
    kind: z.string().optional(),
    body: z.string().optional(),
    position: z.number().optional(),
  })
  .default({});

export const PATCH = bffRoute({
  body: updateContent,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const content = await getScriptService().updateContent(actor, params.id, params.contentId, body);
    return content && Response.json({ content });
  },
});

export const DELETE = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const content = await getScriptService().deleteContent(actor, params.id, params.contentId);
    return content && new Response(null, { status: 204 });
  },
});
