import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getCatalogService } from "@/server/composition";

const saveTerms = z
  .object({
    kind: z.string().optional(),
    licensePriceCents: z.number().optional(),
    restrictions: z.string().optional(),
    minProductions: z.number().nullish(),
    maxProductions: z.number().nullish(),
  })
  .default({});

export const PUT = bffRoute({
  body: saveTerms,
  notFound: "Project was not found",
  run: async ({ actor, params, body }) => {
    const terms = await getCatalogService().saveTerms(actor, params.id, params.versionId, body);
    return terms && Response.json({ terms });
  },
});
