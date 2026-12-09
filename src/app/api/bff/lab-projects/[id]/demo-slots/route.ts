import { getDemoService } from "@/server/composition";
import { createId } from "@/server/db/scoped";
import { deleteLabAssetBlob, uploadDemoAsset } from "@/server/files/blob-store";
import { scriptRequest } from "@/server/script/bff-handler";
import { TenantScopeError } from "@/server/tenancy/errors";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("multipart/form-data")) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  const form = await request.formData();
  const file = form.get("file");
  const slot = form.get("slot");
  const label = form.get("label");
  const authorship = form.get("authorship");
  const songId = form.get("songId");
  if (!(file instanceof File) || typeof slot !== "string" || typeof label !== "string" || typeof authorship !== "string") {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  return scriptRequest(async (actor) => {
    const preview = await getDemoService().status(actor, id);
    if (!preview) return null;
    if (!preview.canUpload) {
      throw new TenantScopeError("You cannot change this project");
    }
    const assetId = createId("asset");
    const stored = await uploadDemoAsset(id, assetId, file);
    try {
      const saved = await getDemoService().putSlot(actor, id, {
        slot,
        songId: typeof songId === "string" && songId ? songId : null,
        authorship,
        pathname: stored.pathname,
        label,
        contentType: stored.contentType,
        size: stored.size,
      });
      return saved ? Response.json({ file: saved }, { status: 201 }) : null;
    } catch (error) {
      await deleteLabAssetBlob(stored.pathname).catch(() => undefined);
      throw error;
    }
  });
}
