import { requireSession, isResponse } from "@/server/auth/require-session";
import { parseBrandInput, type TenantBrand } from "@/lib/brand";
import { getBrand, saveBrand } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET() {
  const actor = await requireSession({ tenant: true });
  if (isResponse(actor) || !actor.tenantId) {
    return actor instanceof Response ? actor : Response.json({ error: "select a tenant" }, { status: 409 });
  }
  return Response.json({ brand: await getBrand(actor.tenantId) });
}

export async function PUT(request: Request) {
  const actor = await requireSession({ tenant: true });
  if (isResponse(actor) || !actor.tenantId) {
    return actor instanceof Response ? actor : Response.json({ error: "select a tenant" }, { status: 409 });
  }
  const body = (await request.json().catch(() => null)) as Partial<TenantBrand> | null;
  if (!body) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    const brand = parseBrandInput({
      slug: body.slug ?? "",
      name: body.name ?? "",
      primary: body.primary ?? "",
      foreground: body.foreground ?? "",
      logoUrl: body.logoUrl,
      radius: body.radius ?? "",
    });
    return Response.json({ brand: await saveBrand(actor.tenantId, brand) });
  } catch (error) {
    return httpError(error);
  }
}
