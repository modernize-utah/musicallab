import { bffRoute } from "@/server/bff";
import { getLicenseService } from "@/server/composition";

export const GET = bffRoute({
  notFound: "Production was not found",
  run: async ({ actor, params }) => {
    const script = await getLicenseService().getProduction(actor, params.licenseId);
    return script && Response.json({ script });
  },
});
