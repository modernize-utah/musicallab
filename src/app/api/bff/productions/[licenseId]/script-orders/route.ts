import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getScriptDeliveryService } from "@/server/composition";

const NOT_FOUND = "Production was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const preview = await getScriptDeliveryService().previewOrder(actor, params.licenseId);
    return preview && Response.json({ preview });
  },
});

const orderScripts = z.object({
  quantity: z.number().optional(),
  recipientName: z.string().optional(),
  address: z.string().optional(),
  unitPriceCents: z.number().optional(),
  vendor: z.string().nullish(),
});

export const POST = bffRoute({
  body: orderScripts,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const order = await getScriptDeliveryService().orderScripts(actor, params.licenseId, body);
    return order && Response.json({ order }, { status: 201 });
  },
});
