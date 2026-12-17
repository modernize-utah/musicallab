import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getNotesService } from "@/server/composition";

export const GET = bffRoute({
  tenant: true,
  run: async ({ actor }) => Response.json({ notes: await getNotesService().list(actor) }),
});

const createNote = z.object({
  title: z.string(),
  body: z.string().catch(""),
});

export const POST = bffRoute({
  tenant: true,
  body: createNote,
  run: async ({ actor, body }) => {
    const note = await getNotesService().create(actor, body);
    return Response.json({ note }, { status: 201 });
  },
});
