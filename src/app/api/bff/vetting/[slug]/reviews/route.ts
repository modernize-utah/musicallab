import { getVettingService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const body = (await request.json().catch(() => null)) as { targetType?: string; songId?: string | null; score?: number | null; body?: string } | null;
  if (!body) return Response.json({ error: "invalid request" }, { status: 400 });
  return scriptRequest(async (actor) => {
    const projectId = await getVettingService().idForSlug(slug);
    if (!projectId) return null;
    const vetting = await getVettingService().review(actor, projectId, body);
    return vetting ? Response.json({ vetting }, { status: 201 }) : null;
  });
}
