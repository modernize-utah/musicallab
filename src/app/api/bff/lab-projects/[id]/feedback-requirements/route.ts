import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getReleaseService } from "@/server/composition";

const saveRequirements = z.object({ instructions: z.string() });

export const PUT = bffRoute({
  body: saveRequirements,
  notFound: "Project was not found",
  run: async ({ actor, params, body }) => {
    const requirements = await getReleaseService().saveRequirements(actor, params.id, body.instructions);
    return requirements && Response.json({ requirements });
  },
});
