import { bffRoute } from "@/server/bff";
import { getDemoService } from "@/server/composition";

export const POST = bffRoute({
  notFound: "Project was not found",
  run: async ({ actor, params }) => {
    const demo = await getDemoService().revoke(actor, params.id);
    return demo && Response.json({ demo });
  },
});
