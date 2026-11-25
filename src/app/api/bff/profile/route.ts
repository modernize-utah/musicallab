import { isResponse, requireSession } from "@/server/auth/require-session";
import { getProfileService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET() {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  return Response.json({ profile: await getProfileService().get(actor) });
}

export async function PUT(request: Request) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    const profile = await getProfileService().update(actor, {
      displayName: typeof body.displayName === "string" ? body.displayName : undefined,
      birthDate: body.birthDate === null ? null : typeof body.birthDate === "string" ? body.birthDate : undefined,
      phone: typeof body.phone === "string" ? body.phone : undefined,
      emailOptIn: typeof body.emailOptIn === "boolean" ? body.emailOptIn : undefined,
      smsOptIn: typeof body.smsOptIn === "boolean" ? body.smsOptIn : undefined,
    });
    return Response.json({ profile });
  } catch (error) {
    return httpError(error);
  }
}
