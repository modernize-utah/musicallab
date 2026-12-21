import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getCommunityService } from "@/server/composition";

export const GET = bffRoute({
  run: async ({ actor }) =>
    Response.json({
      communities: await getCommunityService().list(actor),
      activeTenantId: actor.tenantId,
    }),
});

const createCommunity = z.object({
  name: z.string().min(1),
  slug: z.string().optional(),
  description: z.string().optional(),
});

export const POST = bffRoute({
  body: createCommunity,
  run: async ({ actor, body }) => {
    const community = await getCommunityService().create(actor, body);
    return Response.json({ community }, { status: 201 });
  },
});
