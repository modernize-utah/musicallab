import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getPlanService } from "@/server/composition";

export const GET = bffRoute({
  run: async ({ actor }) => Response.json({ profile: await getPlanService().getSkillProfile(actor) }),
});

const skillProfile = z.object({
  userId: z.string().optional(),
  skills: z.array(z.string()).optional(),
  availability: z.string().optional(),
  hourlyRateCents: z.number().nullish(),
});

export const PUT = bffRoute({
  body: skillProfile,
  run: async ({ actor, body }) => Response.json({ profile: await getPlanService().setSkillProfile(actor, body) }),
});
