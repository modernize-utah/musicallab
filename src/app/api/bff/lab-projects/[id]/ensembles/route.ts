import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getCompanyService } from "@/server/composition";

const NOT_FOUND = "Project was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const ensembles = await getCompanyService().listEnsembles(actor, params.id);
    return ensembles && Response.json({ ensembles });
  },
});

const createEnsemble = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
});

export const POST = bffRoute({
  body: createEnsemble,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const ensemble = await getCompanyService().createEnsemble(actor, params.id, body);
    return ensemble && Response.json({ ensemble }, { status: 201 });
  },
});
