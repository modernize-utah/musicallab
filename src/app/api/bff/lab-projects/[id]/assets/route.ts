import { bffRoute, invalidRequest, readUploadForm } from "@/server/bff";
import { getAssetService } from "@/server/composition";
import { saveOrDiscard, uploadProjectFile } from "@/server/files/blob-store";
import { TenantScopeError } from "@/lib/errors";

const NOT_FOUND = "Project was not found";

export const GET = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params }) => {
    const list = await getAssetService().listAssets(actor, params.id);
    return list && Response.json(list);
  },
});

export const POST = bffRoute({
  notFound: NOT_FOUND,
  run: async ({ actor, params, request }) => {
    const form = await readUploadForm(request);
    const file = form?.file();
    const label = form?.text("label");
    if (!form || !file || label == null) return invalidRequest();

    const assets = getAssetService();
    const preview = await assets.listAssets(actor, params.id);
    if (!preview) return null;
    if (!preview.canWrite) throw new TenantScopeError("You cannot change this project");

    const stored = await uploadProjectFile("assets", params.id, file);
    const asset = await saveOrDiscard(stored, (blob) =>
      assets.createAsset(actor, params.id, {
        label,
        tags: form.list("tags"),
        pathname: blob.pathname,
        contentType: blob.contentType,
        size: blob.size,
        authorship: "human",
      }),
    );
    return asset && Response.json({ asset }, { status: 201 });
  },
});
