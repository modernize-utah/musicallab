import { isResponse, requireSession } from "@/server/auth/require-session";
import { getProjectService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET() {
  const actor = await requireSession({ tenant: true });
  if (isResponse(actor)) {
    return actor;
  }
  try {
    return Response.json({ projects: await getProjectService().list(actor) });
  } catch (error) {
    return httpError(error);
  }
}

export async function POST(request: Request) {
  const actor = await requireSession({ tenant: true });
  if (isResponse(actor)) {
    return actor;
  }
  const body = (await request.json().catch(() => null)) as {
    title?: string;
    summary?: string;
    slug?: string;
    organizationId?: string | null;
  } | null;
  if (!body?.title) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    const project = await getProjectService().create(actor, {
      title: body.title,
      summary: body.summary,
      slug: body.slug,
      organizationId: body.organizationId,
    });
    return Response.json({ project }, { status: 201 });
  } catch (error) {
    return httpError(error);
  }
}
