import { verifyAssetSignature } from "@/lib/asset-url";
import { hasDatabase } from "@/server/db/client";
import { readPublicAsset } from "@/server/db/product-repository";
import { get } from "@vercel/blob";

export async function GET(request: Request, context: { params: Promise<{ assetId: string }> }) {
  if (!hasDatabase()) {
    return Response.json({ error: "database is not configured" }, { status: 503 });
  }
  const { assetId } = await context.params;
  const url = new URL(request.url);
  if (!verifyAssetSignature(assetId, url.searchParams.get("exp") ?? "", url.searchParams.get("sig") ?? "")) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const asset = await readPublicAsset(assetId);
  if (!asset) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) {
    return Response.json({ error: "Blob storage is not configured" }, { status: 503 });
  }
  const result = await get(asset.pathname, { access: "private" });
  if (!result || result.statusCode !== 200 || !result.stream) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  return new Response(result.stream, {
    headers: { "content-type": asset.contentType || "application/octet-stream" },
  });
}
