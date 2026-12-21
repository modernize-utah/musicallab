import { get } from "@vercel/blob";

export async function pitchFileResponse(file: { pathname: string; contentType: string; title: string }) {
  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID) {
    return Response.json({ error: "Blob storage is not configured" }, { status: 503 });
  }
  const result = await get(file.pathname, { access: "private" });
  if (!result || result.statusCode !== 200 || !result.stream) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  const filename = file.title.trim() || "material";
  return new Response(result.stream, {
    headers: {
      "content-type": file.contentType || "application/octet-stream",
      "content-disposition": `attachment; filename="${filename.replaceAll('"', "")}"`,
    },
  });
}
