import { getDemoService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return scriptRequest(async (actor) => {
    const demo = await getDemoService().status(actor, id);
    return demo ? Response.json({ demo }) : null;
  });
}
