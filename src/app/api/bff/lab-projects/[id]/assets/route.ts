import { getAssetService } from "@/server/composition";
import { createId } from "@/server/db/scoped";
import { uploadLabAsset } from "@/server/files/blob-store";
import { scriptRequest } from "@/server/script/bff-handler";
import { TenantScopeError } from "@/server/tenancy/errors";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return scriptRequest(async (actor) => {
    const list = await getAssetService().listAssets(actor, id);
    return list ? Response.json(list) : null;
  });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("multipart/form-data")) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  const form = await request.formData();
  const file = form.get("file");
  const label = form.get("label");
  const tags = form.get("tags");
  if (!(file instanceof File) || typeof label !== "string") {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => {
    const preview = await getAssetService().listAssets(actor, id);
    if (!preview) return null;
    if (!preview.canWrite) {
      throw new TenantScopeError("You cannot change this project");
    }
    const assetId = createId("asset");
    const stored = await uploadLabAsset(id, assetId, file);
    const asset = await getAssetService().createAsset(actor, id, {
      label,
      tags: typeof tags === "string" ? tags.split(",") : [],
      pathname: stored.pathname,
      contentType: stored.contentType,
      size: stored.size,
      authorship: "human",
    });
    return asset ? Response.json({ asset }, { status: 201 }) : null;
  });
}
