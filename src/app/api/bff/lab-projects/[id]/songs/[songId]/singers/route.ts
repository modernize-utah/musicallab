import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getSongService } from "@/server/composition";

const setSingers = z.object({
  characterIds: z.array(z.string()).default([]),
  ensembleIds: z.array(z.string()).default([]),
});

export const PUT = bffRoute({
  body: setSingers,
  notFound: "Project was not found",
  run: async ({ actor, params, body }) => {
    const singers = await getSongService().setSingers(actor, params.id, params.songId, body);
    return singers && Response.json({ singers });
  },
});
