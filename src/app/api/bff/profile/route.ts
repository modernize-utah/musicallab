import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getProfileService } from "@/server/composition";

export const GET = bffRoute({
  run: async ({ actor }) => Response.json({ profile: await getProfileService().get(actor) }),
});

const updateProfile = z.object({
  displayName: z.string().optional().catch(undefined),
  birthDate: z.string().nullable().optional().catch(undefined),
  phone: z.string().optional().catch(undefined),
  emailOptIn: z.boolean().optional().catch(undefined),
  smsOptIn: z.boolean().optional().catch(undefined),
});

export const PUT = bffRoute({
  body: updateProfile,
  run: async ({ actor, body }) => Response.json({ profile: await getProfileService().update(actor, body) }),
});
