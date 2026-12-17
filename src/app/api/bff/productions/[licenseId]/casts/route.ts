import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getAuditionService } from "@/server/composition";

const NOT_FOUND = "Production was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const board = await getAuditionService().board(actor, params.licenseId);
    return board && Response.json(board);
  },
});

const createCast = z.object({
  name: z.string().min(1),
});

export const POST = bffRoute({
  body: createCast,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const cast = await getAuditionService().createCast(actor, params.licenseId, body);
    return cast && Response.json({ cast }, { status: 201 });
  },
});
