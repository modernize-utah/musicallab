import { bffRoute } from "@/server/bff";
import { getPeopleService } from "@/server/composition";

export const GET = bffRoute({
  tenant: false,
  run: async ({ actor, request }) => {
    const token = new URL(request.url).searchParams.get("token") ?? "";
    return Response.json({ invite: await getPeopleService().previewInvite(actor, token) });
  },
});
