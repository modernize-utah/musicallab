import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getTicketService } from "@/server/composition";

const NOT_FOUND = "Production was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const offers = await getTicketService().listOffers(actor, params.licenseId);
    return offers && Response.json({ offers });
  },
});

const createOffer = z.object({
  name: z.string().min(1),
  priceCents: z.number(),
  quantity: z.number(),
  chartId: z.string().nullish(),
});

export const POST = bffRoute({
  body: createOffer,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const offer = await getTicketService().createOffer(actor, params.licenseId, { ...body, chartId: body.chartId ?? null });
    return offer && Response.json({ offer }, { status: 201 });
  },
});
