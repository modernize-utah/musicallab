import { requireTenant } from "@/server/auth/actor";
import { bffRoute } from "@/server/bff";
import { recordFile } from "@/server/db/records";
import { uploadTenantFile } from "@/server/files/blob-store";

export const POST = bffRoute({
  tenant: true,
  run: async ({ actor, request }) => {
    const tenantId = requireTenant(actor);
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return Response.json({ error: "Choose a file" }, { status: 400 });
    }
    const stored = await uploadTenantFile(tenantId, file);
    await recordFile(tenantId, stored);
    return Response.json({ file: { pathname: stored.pathname, size: stored.size } }, { status: 201 });
  },
});
