import { get } from "@vercel/blob";
import { getProgramService } from "@/server/composition";

export async function GET(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const kind = new URL(request.url).searchParams.get("kind");
  const program = await getProgramService().getPublic(token);
  if (!program) return Response.json({ error: "Program was not found" }, { status: 404 });
  const pathname = kind === "cover" ? program.coverPathname : kind === "upload" ? program.uploadPathname : "";
  if (!pathname) return Response.json({ error: "not found" }, { status: 404 });
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) {
    return Response.json({ error: "Blob storage is not configured" }, { status: 503 });
  }
  const result = await get(pathname, { access: "private" });
  if (!result || result.statusCode !== 200 || !result.stream) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  const contentType = pathname.endsWith(".pdf") ? "application/pdf" : pathname.endsWith(".png") ? "image/png" : "application/octet-stream";
  return new Response(result.stream, { headers: { "content-type": contentType } });
}
