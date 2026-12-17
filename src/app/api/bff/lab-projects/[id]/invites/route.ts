import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getLabProjectService } from "@/server/composition";

const createInvite = z.object({
  email: z.string().min(1),
  role: z.string().min(1),
});

export const POST = bffRoute({
  body: createInvite,
  notFound: "Project was not found",
  run: async ({ actor, params, body }) => {
    const invite = await getLabProjectService().invite(actor, params.id, body.email, body.role);
    return invite && Response.json({ invite }, { status: 201 });
  },
});
