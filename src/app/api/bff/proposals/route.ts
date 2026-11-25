import { isResponse, requireSession } from "@/server/auth/require-session";
import { getCastingService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET() {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  try {
    const [applications, guardian] = await Promise.all([
      getCastingService().mine(actor),
      getCastingService().guardianQueue(actor),
    ]);
    return Response.json({ applications, guardian });
  } catch (error) {
    return httpError(error);
  }
}

export async function POST(request: Request) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  const body = (await request.json().catch(() => null)) as {
    needId?: string;
    token?: string;
    description?: string;
    vocalRange?: string;
    gender?: string;
    guardianEmail?: string;
    evidenceCount?: number;
    links?: string[];
    attendance?: Array<{ eventId: string; canAttend: boolean }>;
    proposalId?: string;
    decision?: "approved" | "declined" | "withdraw";
  } | null;
  if (!body) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    if (body.proposalId && body.decision === "withdraw") {
      const proposal = await getCastingService().withdraw(actor, body.proposalId);
      return Response.json({ proposal });
    }
    if (body.proposalId && (body.decision === "approved" || body.decision === "declined")) {
      const proposal = await getCastingService().guardianDecision(actor, body.proposalId, body.decision);
      return Response.json({ proposal });
    }
    if (!body.needId || !body.description) {
      return Response.json({ error: "invalid request" }, { status: 400 });
    }
    const proposal = await getCastingService().apply(actor, {
      needId: body.needId,
      access: body.token ? { token: body.token } : "listed",
      description: body.description,
      vocalRange: body.vocalRange,
      gender: body.gender,
      guardianEmail: body.guardianEmail,
      attendance: body.attendance,
      evidenceCount: body.evidenceCount ?? 0,
      links: Array.isArray(body.links) ? body.links.filter((link) => typeof link === "string") : [],
    });
    return Response.json({ proposal }, { status: 201 });
  } catch (error) {
    return httpError(error);
  }
}
