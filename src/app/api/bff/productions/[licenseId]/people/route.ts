import { bffRoute } from "@/server/bff";
import { getPeopleService } from "@/server/composition";

export const GET = bffRoute({
  notFound: "Production was not found",
  run: async ({ actor, params }) => {
    const roster = await getPeopleService().list(actor, params.licenseId);
    return roster && Response.json(roster);
  },
});
