import { bffRoute } from "@/server/bff";
import { getScheduleService } from "@/server/composition";

export const POST = bffRoute({
  notFound: "Production was not found",
  run: async ({ actor, params }) => {
    const feed = await getScheduleService().rotateFeed(actor, params.licenseId);
    return feed && Response.json(feed, { status: 201 });
  },
});
