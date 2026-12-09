import { getVettingService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { targetType?: string; songId?: string | null };
  return scriptRequest(async (actor) => {
    const vetting = await getVettingService().approve(actor, id, body);
    return vetting ? Response.json({ vetting }) : null;
  });
}
