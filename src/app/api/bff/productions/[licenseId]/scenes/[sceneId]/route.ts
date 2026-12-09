import { isResponse, requireSession } from "@/server/auth/require-session";
import { getScriptDeliveryService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET(_request: Request, context: { params: Promise<{ licenseId: string; sceneId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId, sceneId } = await context.params;
  try {
    const scene = await getScriptDeliveryService().readScene(actor, licenseId, sceneId);
    return scene ? Response.json({ scene }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
