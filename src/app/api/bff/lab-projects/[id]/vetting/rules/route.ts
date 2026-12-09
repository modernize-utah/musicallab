import { getVettingService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    targetType?: string;
    songId?: string | null;
    minReviews?: number;
    minScore?: number | null;
    requireComment?: boolean;
  } | null;
  if (!body) return Response.json({ error: "invalid request" }, { status: 400 });
  return scriptRequest(async (actor) => {
    const vetting = await getVettingService().setRule(actor, id, body);
    return vetting ? Response.json({ vetting }) : null;
  });
}
