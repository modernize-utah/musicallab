import { bffRoute } from "@/server/bff";
import { getPitchService, getRatingService } from "@/server/composition";
import { pitchText } from "@/server/pitches/schemas";

export const GET = bffRoute({
  notFound: "Pitch was not found",
  run: async ({ actor, params }) => {
    const pitch = await getPitchService().get(actor, params.id);
    if (!pitch) return null;
    const rating = pitch.status === "published" ? await getRatingService().summary(params.id, actor.userId) : null;
    return Response.json({ pitch, rating });
  },
});

export const PATCH = bffRoute({
  body: pitchText,
  run: async ({ actor, params, body }) => {
    const pitch = await getPitchService().update(actor, params.id, body);
    return Response.json({ pitch });
  },
});
