import { isResponse, requireSession } from "@/server/auth/require-session";
import { getScheduleService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function POST(_request: Request, context: { params: Promise<{ licenseId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId } = await context.params;
  try {
    const feed = await getScheduleService().rotateFeed(actor, licenseId);
    return feed ? Response.json(feed, { status: 201 }) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
