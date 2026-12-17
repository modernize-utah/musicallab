import { bffRoute } from "@/server/bff";
import { getDemoService } from "@/server/composition";

export const GET = bffRoute({
  notFound: "Project was not found",
  run: async ({ actor, params }) => {
    const demo = await getDemoService().status(actor, params.id);
    return demo && Response.json({ demo });
  },
});
