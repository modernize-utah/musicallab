import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getSeatingService } from "@/server/composition";

const NOT_FOUND = "Production was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const charts = await getSeatingService().list(actor, params.licenseId);
    return charts && Response.json({ charts });
  },
});

const createChart = z.object({
  name: z.string().min(1),
  seats: z
    .array(
      z.object({
        section: z.string().optional(),
        row: z.string().optional(),
        label: z.string(),
      }),
    )
    .optional(),
});

export const POST = bffRoute({
  body: createChart,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const chart = await getSeatingService().createChart(actor, params.licenseId, body.name);
    if (!chart) return null;
    const seats = body.seats?.length ? await getSeatingService().addSeats(actor, params.licenseId, chart.id, body.seats) : [];
    return Response.json({ chart, seats }, { status: 201 });
  },
});
