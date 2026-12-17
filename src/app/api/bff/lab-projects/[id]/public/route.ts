import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getCatalogService } from "@/server/composition";

const setPublic = z.object({ publicAvailable: z.boolean().optional() }).default({});

export const PUT = bffRoute({
  body: setPublic,
  notFound: "Project was not found",
  run: async ({ actor, params, body }) => {
    const result = await getCatalogService().setPublic(actor, params.id, body.publicAvailable === true);
    return result && Response.json(result);
  },
});
