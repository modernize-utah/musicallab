import { Hono } from "hono";
import { z } from "zod";
import type { ScriptDeliveryService } from "@/server/productions/script-delivery-service";
import { pdfFilename } from "@/server/productions/script-pdf";
import { type ApiEnv, missingProduction } from "@/server/api/hono-helpers";

function pdf(filename: string, bytes: Uint8Array) {
  return new Response(Buffer.from(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${filename.replaceAll('"', "")}"`,
    },
  });
}

export function registerDeliveryRoutes(app: Hono<ApiEnv>, delivery: ScriptDeliveryService) {
  app.get("/productions/:licenseId/scenes/:sceneId", async (c) => {
    const scene = await delivery.readScene(c.get("actor"), c.req.param("licenseId"), c.req.param("sceneId"));
    return scene ? c.json({ scene }) : missingProduction();
  });

  app.get("/productions/:licenseId/scenes/:sceneId/download", async (c) => {
    const file = await delivery.renderScenePdf(c.get("actor"), c.req.param("licenseId"), c.req.param("sceneId"));
    return file ? pdf(file.filename || pdfFilename("scene"), file.bytes) : missingProduction();
  });

  app.get("/productions/:licenseId/script/download", async (c) => {
    const file = await delivery.renderScriptPdf(c.get("actor"), c.req.param("licenseId"));
    return file ? pdf(file.filename, file.bytes) : missingProduction();
  });

  app.get("/productions/:licenseId/script-orders", async (c) => {
    const preview = await delivery.previewOrder(c.get("actor"), c.req.param("licenseId"));
    return preview ? c.json({ preview }) : missingProduction();
  });

  app.post("/productions/:licenseId/script-orders", async (c) => {
    const parsed = z
      .object({
        quantity: z.number().optional(),
        recipientName: z.string().optional(),
        address: z.string().optional(),
        unitPriceCents: z.number().optional(),
        vendor: z.string().nullable().optional(),
      })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    const order = await delivery.orderScripts(c.get("actor"), c.req.param("licenseId"), parsed.data);
    return order ? c.json({ order }, 201) : missingProduction();
  });

  app.post("/productions/:licenseId/script-orders/:orderId/cancel", async (c) => {
    const order = await delivery.cancelOrder(c.get("actor"), c.req.param("licenseId"), c.req.param("orderId"));
    return order ? c.json({ order }) : missingProduction();
  });
}
