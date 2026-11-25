import { isResponse, requireSession } from "@/server/auth/require-session";
import { getCommunityService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET() {
  const actor = await requireSession({ tenant: true });
  if (isResponse(actor)) {
    return actor;
  }
  try {
    return Response.json({ organizations: await getCommunityService().listOrganizations(actor) });
  } catch (error) {
    return httpError(error);
  }
}

export async function POST(request: Request) {
  const actor = await requireSession({ tenant: true });
  if (isResponse(actor)) {
    return actor;
  }
  const body = (await request.json().catch(() => null)) as { name?: string; slug?: string } | null;
  if (!body?.name) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    const organization = await getCommunityService().createOrganization(actor, {
      name: body.name,
      slug: body.slug,
    });
    return Response.json({ organization }, { status: 201 });
  } catch (error) {
    return httpError(error);
  }
}
