import { bffRoute } from "@/server/bff";
import { getScheduleService } from "@/server/composition";
import { eventInput } from "@/server/productions/schemas";

const NOT_FOUND = "Production was not found";

export const PATCH = bffRoute({
  body: eventInput,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const event = await getScheduleService().update(actor, params.licenseId, params.eventId, body);
    return event && Response.json({ event });
  },
});

export const DELETE = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const removed = await getScheduleService().remove(actor, params.licenseId, params.eventId);
    return removed ? Response.json({ removed: true }) : null;
  },
});
