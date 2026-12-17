import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getAuditionService } from "@/server/composition";

const publishAudition = z.object({
  title: z.string().min(1),
  opensAt: z.string().min(1),
  closesAt: z.string().min(1),
  videoAllowed: z.boolean(),
  questions: z.array(
    z.object({
      prompt: z.string(),
      required: z.boolean(),
    }),
  ),
});

export const POST = bffRoute({
  body: publishAudition,
  notFound: "Production was not found",
  run: async ({ actor, params, body }) => {
    const audition = await getAuditionService().publish(actor, params.licenseId, body);
    return audition && Response.json({ audition }, { status: 201 });
  },
});
