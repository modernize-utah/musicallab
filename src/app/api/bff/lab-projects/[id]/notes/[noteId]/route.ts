import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getNoteService } from "@/server/composition";

const NOT_FOUND = "Project was not found";

const updateNote = z.object({ body: z.string().optional() }).default({});

export const PATCH = bffRoute({
  body: updateNote,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const note = await getNoteService().updateNote(actor, params.id, params.noteId, body);
    return note && Response.json({ note });
  },
});

export const DELETE = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const note = await getNoteService().deleteNote(actor, params.id, params.noteId);
    return note && new Response(null, { status: 204 });
  },
});
