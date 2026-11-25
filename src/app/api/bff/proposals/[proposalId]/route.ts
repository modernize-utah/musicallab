import { isResponse, requireSession } from "@/server/auth/require-session";
import { getCastingService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function POST(request: Request, context: { params: Promise<{ proposalId: string }> }) {
  const actor = await requireSession({ tenant: true });
  if (isResponse(actor)) {
    return actor;
  }
  const { proposalId } = await context.params;
  const body = (await request.json().catch(() => null)) as { decision?: string; comment?: string } | null;
  try {
    if (body?.decision === "decline") {
      const proposal = await getCastingService().decline(actor, proposalId, body.comment ?? "");
      return Response.json({ proposal });
    }
    const proposal = await getCastingService().accept(actor, proposalId, body?.comment ?? "");
    return Response.json({ proposal });
  } catch (error) {
    return httpError(error);
  }
}
