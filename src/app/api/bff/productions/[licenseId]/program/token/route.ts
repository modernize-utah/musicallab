import { bffRoute } from "@/server/bff";
import { getProgramService } from "@/server/composition";

export const POST = bffRoute({
  notFound: "Program was not found",
  run: async ({ actor, params }) => {
    const program = await getProgramService().rotateToken(actor, params.licenseId);
    return program && Response.json({ program });
  },
});
