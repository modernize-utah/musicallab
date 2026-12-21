import { bffRoute, invalidRequest, readUploadForm } from "@/server/bff";
import { saveOrDiscard, uploadProfileMedia } from "@/server/files/blob-store";
import { getPeopleService } from "@/server/composition";
import { createId } from "@/server/ids";
import { profileMediaPrefix } from "@/server/productions/people-service";

export const GET = bffRoute({
  run: async ({ actor }) => Response.json({ media: await getPeopleService().listMedia(actor) }),
});

export const POST = bffRoute({
  run: async ({ actor, request }) => {
    const form = await readUploadForm(request);
    const kind = form?.text("kind");
    if (!form || (kind !== "image" && kind !== "audio" && kind !== "link")) return invalidRequest();
    const userId = actor.userId ?? "";
    const people = getPeopleService();

    if (kind === "link") {
      const pathname = `${profileMediaPrefix(userId)}${createId("media")}`;
      await people.addMedia(actor, { kind, url: form.text("url") ?? "", pathname, contentType: "text/uri-list" });
      return Response.json({ media: { kind, pathname } }, { status: 201 });
    }

    const file = form.file();
    if (!file) return invalidRequest();
    const stored = await uploadProfileMedia(userId, file);
    await saveOrDiscard(stored, (blob) =>
      people.addMedia(actor, { kind, url: blob.url, pathname: blob.pathname, contentType: blob.contentType }),
    );
    return Response.json({ media: { kind, pathname: stored.pathname } }, { status: 201 });
  },
});
