import { isResponse, requireSession } from "@/server/auth/require-session";
import { getScriptDeliveryService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function POST(_request: Request, context: { params: Promise<{ licenseId: string; orderId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId, orderId } = await context.params;
  try {
    const order = await getScriptDeliveryService().cancelOrder(actor, licenseId, orderId);
    return order ? Response.json({ order }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
