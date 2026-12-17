import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getLabProjectService } from "@/server/composition";

const sponsor = z.object({
  projectManagerUserId: z.string().min(1),
});

export const POST = bffRoute({
  body: sponsor,
  run: async ({ actor, params, body }) => {
    const project = await getLabProjectService().sponsor(actor, params.id, body.projectManagerUserId);
    return Response.json({ project }, { status: 201 });
  },
});
