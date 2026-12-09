import { getBetaService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return scriptRequest(async (actor) => {
    const beta = await getBetaService().revoke(actor, id);
    return beta ? Response.json({ beta }) : null;
  });
}
