import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getPeopleService } from "@/server/composition";

const performerProfile = z.object({
  vocalRange: z.string(),
  training: z.string(),
  interests: z.string(),
});

export const GET = bffRoute({
  run: async ({ actor }) => Response.json({ profile: await getPeopleService().readProfile(actor) }),
});

export const PUT = bffRoute({
  body: performerProfile,
  run: async ({ actor, body }) => {
    await getPeopleService().updateProfile(actor, body);
    return Response.json({ profile: body });
  },
});
