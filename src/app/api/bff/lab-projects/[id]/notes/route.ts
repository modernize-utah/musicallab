import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getNoteService } from "@/server/composition";

const NOT_FOUND = "Project was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params, request }) => {
    const { searchParams } = new URL(request.url);
    const list = await getNoteService().listNotes(actor, params.id, {
      targetType: searchParams.get("targetType") ?? undefined,
      targetId: searchParams.get("targetId") ?? undefined,
    });
    return list && Response.json(list);
  },
});

const createNote = z.object({
  targetType: z.string().min(1),
  targetId: z.string().min(1),
  body: z.string().optional(),
});

export const POST = bffRoute({
  body: createNote,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const note = await getNoteService().createNote(actor, params.id, body);
    return note && Response.json({ note }, { status: 201 });
  },
});
