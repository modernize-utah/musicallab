import { bffRoute } from "@/server/bff";
import { getPitchService } from "@/server/composition";

export const POST = bffRoute({
  run: async ({ actor, params }) => {
    const pitch = await getPitchService().publish(actor, params.id);
    return Response.json({ pitch });
  },
});
