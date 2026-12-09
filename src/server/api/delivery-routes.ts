import { Hono } from "hono";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import type { ScriptDeliveryService } from "@/server/productions/script-delivery-service";
import { pdfFilename } from "@/server/productions/script-pdf";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

type Env = { Variables: { actor: Actor } };

function caught(error: unknown) {
  if (error instanceof ValidationError) return Response.json({ error: error.message }, { status: 400 });
  if (error instanceof TenantScopeError) return Response.json({ error: error.message }, { status: 403 });
  throw error;
}

function missing() {
  return Response.json({ error: "Production was not found" }, { status: 404 });
}

function pdf(filename: string, bytes: Uint8Array) {
  return new Response(Buffer.from(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${filename.replaceAll('"', "")}"`,
    },
  });
}

export function registerDeliveryRoutes(app: Hono<Env>, delivery: ScriptDeliveryService) {
  app.get("/productions/:licenseId/scenes/:sceneId", async (c) => {
    try {
      const scene = await delivery.readScene(c.get("actor"), c.req.param("licenseId"), c.req.param("sceneId"));
      return scene ? c.json({ scene }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/productions/:licenseId/scenes/:sceneId/download", async (c) => {
    try {
      const file = await delivery.renderScenePdf(c.get("actor"), c.req.param("licenseId"), c.req.param("sceneId"));
      return file ? pdf(file.filename || pdfFilename("scene"), file.bytes) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/productions/:licenseId/script/download", async (c) => {
    try {
      const file = await delivery.renderScriptPdf(c.get("actor"), c.req.param("licenseId"));
      return file ? pdf(file.filename, file.bytes) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/productions/:licenseId/script-orders", async (c) => {
    try {
      const preview = await delivery.previewOrder(c.get("actor"), c.req.param("licenseId"));
      return preview ? c.json({ preview }) : missing();
    } catch (error) {
      return caught(error);
    }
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
    try {
      const order = await delivery.orderScripts(c.get("actor"), c.req.param("licenseId"), parsed.data);
      return order ? c.json({ order }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/productions/:licenseId/script-orders/:orderId/cancel", async (c) => {
    try {
      const order = await delivery.cancelOrder(c.get("actor"), c.req.param("licenseId"), c.req.param("orderId"));
      return order ? c.json({ order }) : missing();
    } catch (error) {
      return caught(error);
    }
  });
}
