import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getReleaseService } from "@/server/composition";

const NOT_FOUND = "Production was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const feedback = await getReleaseService().packetForm(actor, params.licenseId);
    return feedback && Response.json({ feedback });
  },
});

const submitPacket = z
  .object({
    overall: z.string().optional(),
    comments: z
      .object({
        scenes: z.record(z.string(), z.string()),
        songs: z.record(z.string(), z.string()),
      })
      .optional(),
  })
  .nullish();

export const POST = bffRoute({
  body: submitPacket,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const packet = await getReleaseService().submitPacket(actor, params.licenseId, body ?? {});
    return packet && Response.json({ packet }, { status: 201 });
  },
});
