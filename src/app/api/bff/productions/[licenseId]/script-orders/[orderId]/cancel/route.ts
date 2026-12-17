import { bffRoute } from "@/server/bff";
import { getScriptDeliveryService } from "@/server/composition";

export const POST = bffRoute({
  notFound: "Production was not found",
  run: async ({ actor, params }) => {
    const order = await getScriptDeliveryService().cancelOrder(actor, params.licenseId, params.orderId);
    return order && Response.json({ order });
  },
});
