import { get } from "@vercel/blob";
import { getAssetService } from "@/server/composition";
import { scriptRequest } from "@/server/script/bff-handler";

export async function GET(_request: Request, context: { params: Promise<{ id: string; assetId: string }> }) {
  const { id, assetId } = await context.params;
  return scriptRequest(async (actor) => {
    const asset = await getAssetService().readAsset(actor, id, assetId);
    if (!asset) return null;
    if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) {
      return Response.json({ error: "Blob storage is not configured" }, { status: 503 });
    }
    const result = await get(asset.pathname, { access: "private" });
    if (!result || result.statusCode !== 200 || !result.stream) {
      return Response.json({ error: "not found" }, { status: 404 });
    }
    return new Response(result.stream, { headers: { "content-type": asset.contentType || "application/octet-stream" } });
  });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string; assetId: string }> }) {
  const { id, assetId } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { label?: string; tags?: string[] };
  return scriptRequest(async (actor) => {
    const asset = await getAssetService().updateAsset(actor, id, assetId, body);
    return asset ? Response.json({ asset }) : null;
  });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string; assetId: string }> }) {
  const { id, assetId } = await context.params;
  return scriptRequest(async (actor) => {
    const asset = await getAssetService().deleteAsset(actor, id, assetId);
    return asset ? new Response(null, { status: 204 }) : null;
  });
}
