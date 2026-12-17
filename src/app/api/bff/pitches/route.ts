import { bffRoute } from "@/server/bff";
import { getPitchService } from "@/server/composition";
import { pitchCreate } from "@/server/pitches/schemas";

export const GET = bffRoute({
  run: async ({ actor }) => {
    return Response.json({ pitches: await getPitchService().list(actor) });
  },
});

export const POST = bffRoute({
  body: pitchCreate,
  run: async ({ actor, body }) => {
    const pitch = await getPitchService().create(actor, body);
    return Response.json({ pitch }, { status: 201 });
  },
});
