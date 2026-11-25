import { requireSession, isResponse } from "@/server/auth/require-session";
import { recordFile } from "@/server/db/records";
import { uploadTenantFile } from "@/server/files/blob-store";
import { httpError } from "@/server/http";

export async function POST(request: Request) {
  const actor = await requireSession({ tenant: true });
  if (isResponse(actor) || !actor.tenantId) {
    return actor instanceof Response ? actor : Response.json({ error: "select a tenant" }, { status: 409 });
  }
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return Response.json({ error: "Choose a file" }, { status: 400 });
  }
  try {
    const stored = await uploadTenantFile(actor.tenantId, file);
    await recordFile(actor.tenantId, stored);
    return Response.json({ file: { pathname: stored.pathname, size: stored.size } }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "Blob storage is not configured") {
      return Response.json({ error: error.message }, { status: 503 });
    }
    return httpError(error);
  }
}
