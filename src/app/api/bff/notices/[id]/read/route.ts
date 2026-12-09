import { isResponse, requireSession } from "@/server/auth/require-session";
import { getAnnouncementService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { id } = await context.params;
  try {
    const read = await getAnnouncementService().markRead(actor, id);
    return read ? Response.json({ read: true }) : Response.json({ error: "Notice was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
