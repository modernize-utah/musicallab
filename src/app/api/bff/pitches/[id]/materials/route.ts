import { bffRoute, invalidRequest } from "@/server/bff";
import { getPitchService } from "@/server/composition";
import { uploadPitchFile } from "@/server/files/blob-store";
import { materialCreate } from "@/server/pitches/schemas";

export const POST = bffRoute({
  notFound: "Pitch was not found",
  run: async ({ actor, params, request }) => {
    const { id } = params;
    const existing = await getPitchService().get(actor, id);
    if (!existing) return null;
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
    const parsed = materialCreate.safeParse(await request.json().catch(() => undefined));
    if (!parsed.success) return invalidRequest(parsed.error.issues);
    const pitch = await getPitchService().addMaterial(actor, id, parsed.data);
    return Response.json({ pitch }, { status: 201 });
  },
});
