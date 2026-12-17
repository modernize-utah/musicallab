import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getPeopleService } from "@/server/composition";

const invitePerson = z.object({
  email: z.string().min(1),
  positions: z.array(z.string()),
});

export const POST = bffRoute({
  body: invitePerson,
  notFound: "Production was not found",
  run: async ({ actor, params, body }) => {
    const invite = await getPeopleService().invite(actor, params.licenseId, body);
    return invite && Response.json({ invite }, { status: 201 });
  },
});
