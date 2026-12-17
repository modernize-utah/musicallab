import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getPeopleService } from "@/server/composition";

const assignPosition = z.object({
  userId: z.string().min(1),
  position: z.string().min(1),
});

export const POST = bffRoute({
  body: assignPosition,
  notFound: "Production was not found",
  run: async ({ actor, params, body }) => {
    const assignment = await getPeopleService().assign(actor, params.licenseId, body);
    return assignment && Response.json({ assignment }, { status: 201 });
  },
});
