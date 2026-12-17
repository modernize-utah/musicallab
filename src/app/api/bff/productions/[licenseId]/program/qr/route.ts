import QRCode from "qrcode";
import { bffRoute } from "@/server/bff";
import { getProgramService } from "@/server/composition";
import { requestOrigin } from "@/lib/checkout";

export const GET = bffRoute({
  notFound: "Program was not found",
  run: async ({ actor, params, request }) => {
    const url = await getProgramService().qrTarget(actor, params.licenseId, requestOrigin(request));
    if (!url) return null;
    const png = await QRCode.toBuffer(url, { type: "png", margin: 1, width: 512 });
    return new Response(new Uint8Array(png), {
      headers: { "content-type": "image/png", "content-disposition": "attachment; filename=\"program.png\"" },
    });
  },
});
