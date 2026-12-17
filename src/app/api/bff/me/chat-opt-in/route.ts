import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getChatService } from "@/server/composition";

export const GET = bffRoute({
  run: async ({ actor }) => Response.json(await getChatService().chatPreference(actor)),
});

const chatOptIn = z.object({
  enabled: z.boolean(),
});

export const PUT = bffRoute({
  body: chatOptIn,
  run: async ({ actor, body }) => Response.json(await getChatService().setChatOptIn(actor, body.enabled)),
});
