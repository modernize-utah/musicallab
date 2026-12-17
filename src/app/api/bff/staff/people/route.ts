import { bffRoute } from "@/server/bff";
import { getLabProjectService } from "@/server/composition";

export const GET = bffRoute({
  run: async ({ actor }) => Response.json({ people: await getLabProjectService().listStaff(actor) }),
});
