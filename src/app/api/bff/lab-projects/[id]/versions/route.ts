import { getVersionService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return scriptRequest(async (actor) => {
    const list = await getVersionService().listVersions(actor, id);
    return list ? Response.json(list) : null;
  });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { label?: string };
  return scriptRequest(async (actor) => {
    const version = await getVersionService().snapshot(actor, id, body);
    return version ? Response.json({ version }, { status: 201 }) : null;
  });
}
