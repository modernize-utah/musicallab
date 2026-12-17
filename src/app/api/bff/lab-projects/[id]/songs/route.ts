import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getSongService } from "@/server/composition";

const NOT_FOUND = "Project was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const list = await getSongService().list(actor, params.id);
    return list && Response.json(list);
  },
});

const createSong = z.object({
  sceneId: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
});

export const POST = bffRoute({
  body: createSong,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const song = await getSongService().create(actor, params.id, body);
    return song && Response.json({ song }, { status: 201 });
  },
});
