import { bffRoute, invalidRequest, readUploadForm } from "@/server/bff";
import { getDemoService } from "@/server/composition";
import { saveOrDiscard, uploadProjectFile } from "@/server/files/blob-store";
import { TenantScopeError } from "@/lib/errors";

export const POST = bffRoute({
  notFound: "Project was not found",
  run: async ({ actor, params, request }) => {
    const form = await readUploadForm(request);
    const file = form?.file();
    const slot = form?.text("slot");
    const label = form?.text("label");
    const authorship = form?.text("authorship");
    if (!form || !file || slot == null || label == null || authorship == null) return invalidRequest();

    const demos = getDemoService();
    const preview = await demos.status(actor, params.id);
    if (!preview) return null;
    if (!preview.canUpload) throw new TenantScopeError("You cannot change this project");

    const stored = await uploadProjectFile("demo", params.id, file);
    const saved = await saveOrDiscard(stored, (blob) =>
      demos.putSlot(actor, params.id, {
        slot,
        songId: form.text("songId") || null,
        authorship,
        label,
        pathname: blob.pathname,
        contentType: blob.contentType,
        size: blob.size,
      }),
    );
    return saved && Response.json({ file: saved }, { status: 201 });
  },
});
