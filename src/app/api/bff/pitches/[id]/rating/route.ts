import { bffRoute } from "@/server/bff";
import { getRatingService } from "@/server/composition";
import { ratingInput } from "@/server/pitches/schemas";

export const PUT = bffRoute({
  body: ratingInput,
  run: async ({ actor, params, body }) => {
    const summary = await getRatingService().rate(actor, params.id, body.score);
    return Response.json({ summary });
  },
});
