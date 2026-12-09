import { isResponse, requireSession } from "@/server/auth/require-session";
import { getPlatformService, getStaffDecisionService } from "@/server/composition";
import { httpError } from "@/server/http";
import type { StaffDecisionName } from "@/lib/pitch-standing";

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  const body = (await request.json().catch(() => null)) as {
    score?: number;
    decision?: StaffDecisionName;
    tosCompliant?: boolean;
    comment?: string;
  } | null;
  if (!body || typeof body.score !== "number" || (body.decision !== "greenlit" && body.decision !== "rejected") || typeof body.tosCompliant !== "boolean") {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  const { id } = await context.params;
  try {
    await getPlatformService().requireStaff(actor);
    const pitch = await getStaffDecisionService().save(actor, id, {
      score: body.score,
      decision: body.decision,
      tosCompliant: body.tosCompliant,
      comment: body.comment,
    });
    return Response.json({ pitch });
  } catch (error) {
    return httpError(error);
  }
}
