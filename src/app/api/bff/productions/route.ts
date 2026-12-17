import { bffRoute } from "@/server/bff";
import { getLicenseService } from "@/server/composition";

export const GET = bffRoute({
  run: async ({ actor }) => Response.json({ productions: await getLicenseService().list(actor) }),
});
