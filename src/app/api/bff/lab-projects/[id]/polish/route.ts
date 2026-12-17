import { bffRoute } from "@/server/bff";
import { getReleaseService } from "@/server/composition";

export const GET = bffRoute({
  notFound: "Project was not found",
  run: async ({ actor, params }) => {
    const polish = await getReleaseService().polishBoard(actor, params.id);
    return polish && Response.json({ polish });
  },
});
