import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getChatService } from "@/server/composition";

const NOT_FOUND = "Production was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const channels = await getChatService().listChannels(actor, params.licenseId);
    return channels && Response.json({ channels });
  },
});

const createChannel = z.object({
  kind: z.string().min(1),
  name: z.string().optional(),
  memberIds: z.array(z.string()),
});

export const POST = bffRoute({
  body: createChannel,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const channel = body.kind === "dm"
      ? await getChatService().openDm(actor, params.licenseId, body.memberIds[0] ?? "")
      : await getChatService().createGroup(actor, params.licenseId, { name: body.name ?? "", memberIds: body.memberIds });
    return channel && Response.json({ channel }, { status: 201 });
  },
});
