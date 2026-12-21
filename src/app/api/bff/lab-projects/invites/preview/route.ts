import { bffRoute } from "@/server/bff";
import { getLabProjectService } from "@/server/composition";

export const GET = bffRoute({
  tenant: false,
  run: async ({ actor, request }) => {
    const token = new URL(request.url).searchParams.get("token") ?? "";
    return Response.json({ invite: await getLabProjectService().previewInvite(actor, token) });
  },
});
