import { getPlanService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function GET() {
  return scriptRequest(async (actor) => {
    const profile = await getPlanService().getSkillProfile(actor);
    return Response.json({ profile });
  });
}

export async function PUT(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    userId?: string;
    skills?: string[];
    availability?: string;
    hourlyRateCents?: number | null;
  } | null;
  if (!body) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => Response.json({ profile: await getPlanService().setSkillProfile(actor, body) }));
}
