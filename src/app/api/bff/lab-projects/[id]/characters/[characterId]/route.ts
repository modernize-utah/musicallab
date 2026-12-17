import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getCompanyService } from "@/server/composition";

const NOT_FOUND = "That record was not found";

const updateCharacter = z.object({
  name: z.string().optional(),
  description: z.string().optional(),
});

export const PATCH = bffRoute({
  body: updateCharacter,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const character = await getCompanyService().updateCharacter(actor, params.id, params.characterId, body);
    return character && Response.json({ character });
  },
});

export const DELETE = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const character = await getCompanyService().deleteCharacter(actor, params.id, params.characterId);
    return character && new Response(null, { status: 204 });
  },
});
