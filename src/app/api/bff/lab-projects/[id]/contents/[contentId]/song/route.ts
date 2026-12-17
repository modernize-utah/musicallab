import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getSongService } from "@/server/composition";

const linkSong = z.object({ songId: z.string().nullable() });

export const POST = bffRoute({
  body: linkSong,
  notFound: "Project was not found",
  run: async ({ actor, params, body }) => {
    const content = await getSongService().linkContent(actor, params.id, params.contentId, body.songId);
    return content && Response.json({ content });
  },
});
