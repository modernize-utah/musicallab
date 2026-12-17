import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getAuditionService } from "@/server/composition";

const addNote = z.object({
  body: z.string().min(1),
});

export const POST = bffRoute({
  body: addNote,
  notFound: "Production was not found",
  run: async ({ actor, params, body }) => {
    const note = await getAuditionService().addNote(actor, params.applicationId, body.body);
    return note && Response.json({ note }, { status: 201 });
  },
});
