import { bffRoute } from "@/server/bff";
import { getStaffDecisionService } from "@/server/composition";

export const GET = bffRoute({
  notFound: "Pitch was not found",
  run: async ({ actor, params }) => {
    const standing = await getStaffDecisionService().eligibility(actor, params.id);
    return standing && Response.json({ standing });
  },
});
