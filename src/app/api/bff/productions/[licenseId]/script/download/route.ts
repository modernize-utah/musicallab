import { isResponse, requireSession } from "@/server/auth/require-session";
import { getScriptDeliveryService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET(_request: Request, context: { params: Promise<{ licenseId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId } = await context.params;
  try {
    const file = await getScriptDeliveryService().renderScriptPdf(actor, licenseId);
    if (!file) return Response.json({ error: "Production was not found" }, { status: 404 });
    return new Response(Buffer.from(file.bytes), {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="${file.filename.replaceAll('"', "")}"`,
      },
    });
  } catch (error) {
    return httpError(error);
  }
}
