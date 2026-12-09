import { isResponse, requireSession } from "@/server/auth/require-session";
import type { Actor } from "@/server/auth/actor";
import { httpError } from "@/server/http";

export async function scriptRequest(run: (actor: Actor) => Promise<Response | null>) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  try {
    const response = await run(actor);
    if (!response) {
      return Response.json({ error: "Project was not found" }, { status: 404 });
    }
    return response;
  } catch (error) {
    return httpError(error);
  }
}
