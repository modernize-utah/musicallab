import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getCompanyService } from "@/server/composition";

const NOT_FOUND = "That record was not found";

const updateLocation = z.object({
  name: z.string().optional(),
  description: z.string().optional(),
});

export const PATCH = bffRoute({
  body: updateLocation,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const location = await getCompanyService().updateLocation(actor, params.id, params.locationId, body);
    return location && Response.json({ location });
  },
});

export const DELETE = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const location = await getCompanyService().deleteLocation(actor, params.id, params.locationId);
    return location && new Response(null, { status: 204 });
  },
});
