import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getSongService } from "@/server/composition";

const moveSong = z.object({ sceneId: z.string().min(1) });

export const POST = bffRoute({
  body: moveSong,
  notFound: "Project was not found",
  run: async ({ actor, params, body }) => {
    const song = await getSongService().move(actor, params.id, params.songId, body.sceneId);
    return song && Response.json({ song });
  },
});
