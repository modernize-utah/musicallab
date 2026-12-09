import { isResponse, requireSession } from "@/server/auth/require-session";
import { getPlatformService, getRatingService } from "@/server/composition";
import { httpError } from "@/server/http";

async function staffOrResponse() {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  try {
    await getPlatformService().requireStaff(actor);
  } catch (error) {
    return httpError(error);
  }
  return actor;
}

export async function GET() {
  const actor = await staffOrResponse();
  if (isResponse(actor)) {
    return actor;
  }
  try {
    return Response.json(await getRatingService().getThresholds(actor));
  } catch (error) {
    return httpError(error);
  }
}

export async function PUT(request: Request) {
  const actor = await staffOrResponse();
  if (isResponse(actor)) {
    return actor;
  }
  const body = (await request.json().catch(() => null)) as { minRatings?: number; minAverage?: number } | null;
  if (!body || typeof body.minRatings !== "number" || typeof body.minAverage !== "number") {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    const thresholds = await getRatingService().updateThresholds(actor, {
      minRatings: body.minRatings,
      minAverage: body.minAverage,
    });
    return Response.json({ thresholds });
  } catch (error) {
    return httpError(error);
  }
}
