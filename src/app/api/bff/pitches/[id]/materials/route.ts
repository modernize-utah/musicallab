import { isResponse, requireSession } from "@/server/auth/require-session";
import { getPitchService, getPlatformService } from "@/server/composition";
import { uploadPitchFile } from "@/server/files/blob-store";
import { httpError } from "@/server/http";
import type { MaterialInput } from "@/server/pitches/pitch-service";

async function actorOrResponse() {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) {
    return actor;
  }
  try {
    await getPlatformService().ensureMember(actor);
  } catch (error) {
    return httpError(error);
  }
  return actor;
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await actorOrResponse();
  if (isResponse(actor)) {
    return actor;
  }
  const { id } = await context.params;
  try {
    const existing = await getPitchService().get(actor, id);
    if (!existing) {
      return Response.json({ error: "Pitch was not found" }, { status: 404 });
    }
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) {
        return Response.json({ error: "A file is required" }, { status: 400 });
      }
      const kindValue = form.get("kind");
      const titleValue = form.get("title");
      const kind = kindValue === "artwork" ? "artwork" : "file";
      const title = typeof titleValue === "string" ? titleValue : "";
      const stored = await uploadPitchFile(id, file);
      const pitch = await getPitchService().addMaterial(actor, id, {
        kind,
        title,
        pathname: stored.pathname,
        contentType: stored.contentType,
      });
      return Response.json({ pitch }, { status: 201 });
    }
    const body = (await request.json().catch(() => null)) as MaterialInput | null;
    if (!body || typeof body.kind !== "string") {
      return Response.json({ error: "invalid request" }, { status: 400 });
    }
    const pitch = await getPitchService().addMaterial(actor, id, body);
    return Response.json({ pitch }, { status: 201 });
  } catch (error) {
    return httpError(error);
  }
}
