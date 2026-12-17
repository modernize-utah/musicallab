import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getChatService } from "@/server/composition";

const NOT_FOUND = "Channel was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const messages = await getChatService().listMessages(actor, params.channelId);
    return messages && Response.json({ messages });
  },
});

const postMessage = z.object({
  body: z.string().min(1),
});

export const POST = bffRoute({
  body: postMessage,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const message = await getChatService().post(actor, params.channelId, body.body);
    return message && Response.json({ message }, { status: 201 });
  },
});
