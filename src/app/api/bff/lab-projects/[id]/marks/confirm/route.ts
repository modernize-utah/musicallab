import { bffRoute } from "@/server/bff";
import { getReleaseService } from "@/server/composition";

export const POST = bffRoute({
  notFound: "Project was not found",
  run: async ({ actor, params }) => {
    const confirmation = await getReleaseService().confirmMarks(actor, params.id);
    return confirmation && Response.json({ confirmation });
  },
});
