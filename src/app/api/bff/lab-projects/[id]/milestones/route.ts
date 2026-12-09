import { getPlanService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { title?: string; kind?: string; targetOn?: string | null } | null;
  if (!body) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => {
    const milestone = await getPlanService().addMilestone(actor, id, body);
    return milestone ? Response.json({ milestone }, { status: 201 }) : null;
  });
}
