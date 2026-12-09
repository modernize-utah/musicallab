import { getVettingService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return scriptRequest(async (actor) => {
    const vetting = await getVettingService().enterBetaPrep(actor, id);
    return vetting ? Response.json({ vetting }) : null;
  });
}
