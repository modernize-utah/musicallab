import { get } from "@vercel/blob";
import { z } from "zod";
import { bffRoute } from "@/server/bff";
import { getAssetService } from "@/server/composition";

const NOT_FOUND = "Project was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const asset = await getAssetService().readAsset(actor, params.id, params.assetId);
    if (!asset) return null;
    if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) {
      return Response.json({ error: "Blob storage is not configured" }, { status: 503 });
    }
    const result = await get(asset.pathname, { access: "private" });
    if (!result || result.statusCode !== 200 || !result.stream) {
      return Response.json({ error: "not found" }, { status: 404 });
    }
    return new Response(result.stream, { headers: { "content-type": asset.contentType || "application/octet-stream" } });
  },
});

const updateAsset = z
  .object({
    label: z.string().optional(),
    tags: z.array(z.string()).optional(),
  })
  .default({});

export const PATCH = bffRoute({
  body: updateAsset,
  notFound: NOT_FOUND,
  run: async ({ actor, params, body }) => {
    const asset = await getAssetService().updateAsset(actor, params.id, params.assetId, body);
    return asset && Response.json({ asset });
  },
});

export const DELETE = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const asset = await getAssetService().deleteAsset(actor, params.id, params.assetId);
    return asset && new Response(null, { status: 204 });
  },
});
