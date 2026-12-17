import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getScriptService } from "@/server/composition";

const NOT_FOUND = "Project was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const acts = await getScriptService().listActs(actor, params.id);
    return acts && Response.json({ acts });
  },
});

const createAct = z.object({ title: z.string().optional() }).default({});

export const POST = bffRoute({
  body: createAct,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const act = await getScriptService().createAct(actor, params.id, body);
    return act && Response.json({ act }, { status: 201 });
  },
});
