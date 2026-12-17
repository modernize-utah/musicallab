import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getCompanyService } from "@/server/composition";

const NOT_FOUND = "That record was not found";

const updateEnsemble = z.object({
  name: z.string().optional(),
  description: z.string().optional(),
});

export const PATCH = bffRoute({
  body: updateEnsemble,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const ensemble = await getCompanyService().updateEnsemble(actor, params.id, params.ensembleId, body);
    return ensemble && Response.json({ ensemble });
  },
});

export const DELETE = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const ensemble = await getCompanyService().deleteEnsemble(actor, params.id, params.ensembleId);
    return ensemble && new Response(null, { status: 204 });
  },
});
