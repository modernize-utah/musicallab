import { isResponse, requireSession } from "@/server/auth/require-session";
import { createId } from "@/server/db/scoped";
import { uploadProfileMedia } from "@/server/files/blob-store";
import { getPeopleService } from "@/server/composition";
import { profileMediaPrefix } from "@/server/productions/people-service";
import { httpError } from "@/server/http";

export async function POST(request: Request) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("multipart/form-data")) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  const form = await request.formData();
  const file = form.get("file");
  const kind = form.get("kind");
  if (!(file instanceof File) || (kind !== "image" && kind !== "audio" && kind !== "link")) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  try {
    const mediaId = createId("media");
    const userId = actor.userId ?? "";
    const stored = kind === "link"
      ? { pathname: `${profileMediaPrefix(userId)}${mediaId}`, url: String(form.get("url") ?? ""), contentType: "text/uri-list" }
      : await uploadProfileMedia(userId, mediaId, file);
    await getPeopleService().addMedia(actor, { kind, url: stored.url, pathname: stored.pathname, contentType: stored.contentType });
    return Response.json({ media: { kind, pathname: stored.pathname } }, { status: 201 });
  } catch (error) {
    return httpError(error);
  }
}
