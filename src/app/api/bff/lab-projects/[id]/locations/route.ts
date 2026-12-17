import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getCompanyService } from "@/server/composition";

const NOT_FOUND = "Project was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const locations = await getCompanyService().listLocations(actor, params.id);
    return locations && Response.json({ locations });
  },
});

const createLocation = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
});

export const POST = bffRoute({
  body: createLocation,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const location = await getCompanyService().createLocation(actor, params.id, body);
    return location && Response.json({ location }, { status: 201 });
  },
});
