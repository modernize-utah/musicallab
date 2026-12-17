import { get } from "@vercel/blob";
import { bffRoute } from "@/server/bff";
import { getLicenseService } from "@/server/composition";

export const GET = bffRoute({
  notFound: "Production was not found",
  run: async ({ actor, params }) => {
    const asset = await getLicenseService().readAsset(actor, params.licenseId, params.assetId);
    if (!asset) return null;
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
  },
});
