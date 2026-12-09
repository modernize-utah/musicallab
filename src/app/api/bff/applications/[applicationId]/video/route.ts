import { get } from "@vercel/blob";
import { isResponse, requireSession } from "@/server/auth/require-session";
import { getAuditionService } from "@/server/composition";
import { httpError } from "@/server/http";

export async function GET(_request: Request, context: { params: Promise<{ applicationId: string }> }) {
  const actor = await requireSession({ tenant: false });
  if (isResponse(actor)) return actor;
  const { applicationId } = await context.params;
  try {
    const application = await getAuditionService().readApplication(actor, applicationId);
    if (!application?.videoPathname) return Response.json({ error: "Production was not found" }, { status: 404 });
    if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) {
      return Response.json({ error: "Blob storage is not configured" }, { status: 503 });
    }
    const result = await get(application.videoPathname, { access: "private" });
    if (!result || result.statusCode !== 200 || !result.stream) return Response.json({ error: "not found" }, { status: 404 });
    return new Response(result.stream, { headers: { "content-type": "video/mp4" } });
  } catch (error) {
    return httpError(error);
  }
}
