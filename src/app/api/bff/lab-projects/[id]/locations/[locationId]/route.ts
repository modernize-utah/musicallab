import { getCompanyService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function PATCH(request: Request, context: { params: Promise<{ id: string; locationId: string }> }) {
  const { id, locationId } = await context.params;
  const body = (await request.json().catch(() => null)) as { name?: string; description?: string } | null;
  if (!body) return Response.json({ error: "invalid request" }, { status: 400 });
  return scriptRequest(async (actor) => {
    const location = await getCompanyService().updateLocation(actor, id, locationId, body);
    return location ? Response.json({ location }) : Response.json({ error: "That record was not found" }, { status: 404 });
  });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string; locationId: string }> }) {
  const { id, locationId } = await context.params;
  return scriptRequest(async (actor) => {
    const location = await getCompanyService().deleteLocation(actor, id, locationId);
    return location ? new Response(null, { status: 204 }) : Response.json({ error: "That record was not found" }, { status: 404 });
  });
}
