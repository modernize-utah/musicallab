import { isResponse, requireSession } from "@/server/auth/require-session";
import { getLicenseService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { slug } = await context.params;
  const body = (await request.json().catch(() => null)) as { companyName?: string; producerTenantId?: string | null } | null;
  if (!body?.companyName?.trim()) return Response.json({ error: "Name the company" }, { status: 400 });
  try {
    const license = await getLicenseService().accept(actor, {
      slug,
      companyName: body.companyName,
      producerTenantId: body.producerTenantId,
    });
    return license
      ? Response.json({ license }, { status: 201 })
      : Response.json({ error: "Production was not found" }, { status: 404 });
  } catch (error) {
    return httpError(error);
  }
}
