import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getProgramService } from "@/server/composition";

const addSponsor = z.object({
  name: z.string().min(1),
  level: z.string().optional(),
});

export const POST = bffRoute({
  body: addSponsor,
  notFound: "Production was not found",
  run: async ({ actor, params, body }) => {
    const sponsor = await getProgramService().addSponsor(actor, params.licenseId, body);
    return sponsor && Response.json({ sponsor }, { status: 201 });
  },
});
