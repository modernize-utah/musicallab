import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getCompanyService } from "@/server/composition";

const NOT_FOUND = "Project was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const characters = await getCompanyService().listCharacters(actor, params.id);
    return characters && Response.json({ characters });
  },
});

const createCharacter = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
});

export const POST = bffRoute({
  body: createCharacter,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const character = await getCompanyService().createCharacter(actor, params.id, body);
    return character && Response.json({ character }, { status: 201 });
  },
});
