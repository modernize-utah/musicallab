import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getAuditionService } from "@/server/composition";

const place = z.object({
  userId: z.string().min(1),
  characterId: z.string().min(1),
  understudy: z.boolean(),
});

export const POST = bffRoute({
  body: place,
  notFound: "Production was not found",
  run: async ({ actor, params, body }) => {
    const placement = await getAuditionService().place(actor, params.castId, body);
    return placement && Response.json({ placement }, { status: 201 });
  },
});
