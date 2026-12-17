import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getVersionService } from "@/server/composition";

const NOT_FOUND = "Project was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const list = await getVersionService().listVersions(actor, params.id);
    return list && Response.json(list);
  },
});

const snapshot = z.object({ label: z.string().optional() }).default({});

export const POST = bffRoute({
  body: snapshot,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const version = await getVersionService().snapshot(actor, params.id, body);
    return version && Response.json({ version }, { status: 201 });
  },
});
