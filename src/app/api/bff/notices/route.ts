import { isResponse, requireSession } from "@/server/auth/require-session";
import { getAnnouncementService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET() {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  try {
    return Response.json({ notices: await getAnnouncementService().listMine(actor) });
  } catch (error) {
    return httpError(error);
  }
}
