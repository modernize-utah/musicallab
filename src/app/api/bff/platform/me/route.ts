import { bffRoute } from "@/server/bff";
import { getPlatformService } from "@/server/composition";

export const GET = bffRoute({
  run: async ({ actor }) => Response.json(await getPlatformService().ensureMember(actor)),
});
