import { get } from "@vercel/blob";
import { bffRoute } from "@/server/bff";
import { getAuditionService } from "@/server/composition";

export const GET = bffRoute({
  notFound: "Production was not found",
  run: async ({ actor, params }) => {
    const application = await getAuditionService().readApplication(actor, params.applicationId);
    if (!application?.videoPathname) return null;
    if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) {
      return Response.json({ error: "Blob storage is not configured" }, { status: 503 });
    }
    const result = await get(application.videoPathname, { access: "private" });
    if (!result || result.statusCode !== 200 || !result.stream) return Response.json({ error: "not found" }, { status: 404 });
    return new Response(result.stream, { headers: { "content-type": "video/mp4" } });
  },
});
