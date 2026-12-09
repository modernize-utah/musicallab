import { isResponse, requireSession } from "@/server/auth/require-session";
import { getPeopleService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET(_request: Request, context: { params: Promise<{ licenseId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { licenseId } = await context.params;
  try {
    const roster = await getPeopleService().list(actor, licenseId);
    return roster ? Response.json(roster) : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
