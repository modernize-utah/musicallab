import { getScheduleService } from "@/server/composition";

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const body = await getScheduleService().feed(token);
  if (!body) return Response.json({ error: "Calendar was not found" }, { status: 404 });
  return new Response(body, { headers: { "content-type": "text/calendar; charset=utf-8" } });
}
