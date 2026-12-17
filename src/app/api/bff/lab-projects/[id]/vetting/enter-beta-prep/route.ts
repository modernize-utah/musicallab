import { bffRoute } from "@/server/bff";
import { getVettingService } from "@/server/composition";

export const POST = bffRoute({
  notFound: "Project was not found",
  run: async ({ actor, params }) => {
    const vetting = await getVettingService().enterBetaPrep(actor, params.id);
    return vetting && Response.json({ vetting });
  },
});
