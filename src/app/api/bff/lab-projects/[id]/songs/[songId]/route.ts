import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getSongService } from "@/server/composition";

const NOT_FOUND = "Project was not found";

const updateSong = z
  .object({
    title: z.string().optional(),
    description: z.string().optional(),
  })
  .default({});

export const PATCH = bffRoute({
  body: updateSong,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const song = await getSongService().update(actor, params.id, params.songId, body);
    return song && Response.json({ song });
  },
});

export const DELETE = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const song = await getSongService().remove(actor, params.id, params.songId);
    return song && new Response(null, { status: 204 });
  },
});
