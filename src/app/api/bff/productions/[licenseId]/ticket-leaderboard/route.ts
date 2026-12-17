import { bffRoute } from "@/server/bff";
import { getTicketService } from "@/server/composition";

export const GET = bffRoute({
  notFound: "Production was not found",
  run: async ({ actor, params }) => {
    const leaderboard = await getTicketService().leaderboard(actor, params.licenseId);
    return leaderboard && Response.json({ leaderboard });
  },
});
