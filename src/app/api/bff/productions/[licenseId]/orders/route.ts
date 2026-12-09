import { isResponse, requireSession } from "@/server/auth/require-session";
import { getTicketService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function POST(request: Request, context: { params: Promise<{ licenseId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId } = await context.params;
  const body = (await request.json().catch(() => null)) as { offerId?: string; quantity?: number; referralCode?: string; discountCode?: string } | null;
  if (!body?.offerId || typeof body.quantity !== "number") return Response.json({ error: "invalid request" }, { status: 400 });
  try {
    const order = await getTicketService().createOrder(actor, licenseId, body as { offerId: string; quantity: number; referralCode?: string; discountCode?: string });
    return order ? Response.json({ order }, { status: 201 }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
