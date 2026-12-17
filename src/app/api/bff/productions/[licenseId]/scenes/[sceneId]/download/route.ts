import { bffRoute } from "@/server/bff";
import { getScriptDeliveryService } from "@/server/composition";

export const GET = bffRoute({
  notFound: "Production was not found",
  run: async ({ actor, params }) => {
    const file = await getScriptDeliveryService().renderScenePdf(actor, params.licenseId, params.sceneId);
    return file && new Response(Buffer.from(file.bytes), {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="${file.filename.replaceAll('"', "")}"`,
      },
    });
  },
});
