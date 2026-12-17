import { bffRoute } from "@/server/bff";
import { getScheduleService } from "@/server/composition";
import { eventInput } from "@/server/productions/schemas";

const NOT_FOUND = "Production was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const board = await getScheduleService().list(actor, params.licenseId);
    return board && Response.json(board);
  },
});

export const POST = bffRoute({
  body: eventInput,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const event = await getScheduleService().create(actor, params.licenseId, body);
    return event && Response.json({ event }, { status: 201 });
  },
});
