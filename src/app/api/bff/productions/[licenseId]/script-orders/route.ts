import { isResponse, requireSession } from "@/server/auth/require-session";
import { getScriptDeliveryService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET(_request: Request, context: { params: Promise<{ licenseId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId } = await context.params;
  try {
    const preview = await getScriptDeliveryService().previewOrder(actor, licenseId);
    return preview ? Response.json({ preview }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ licenseId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    quantity?: number;
    recipientName?: string;
    address?: string;
    unitPriceCents?: number;
    vendor?: string | null;
  } | null;
  if (!body) return Response.json({ error: "invalid request" }, { status: 400 });
  try {
    const order = await getScriptDeliveryService().orderScripts(actor, licenseId, body);
    return order ? Response.json({ order }, { status: 201 }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
