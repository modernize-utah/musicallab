import { Hono } from "hono";
import QRCode from "qrcode";
import { requestOrigin } from "@/lib/checkout";
import { type ProgramService, toCsv } from "@/server/productions/program-service";
import { type ApiEnv } from "@/server/api/hono-helpers";

export function registerPublicProgramRoutes(app: Hono<ApiEnv>, programs: ProgramService) {
  app.get("/programs/:token", async (c) => {
    const program = await programs.getPublic(c.req.param("token"));
    return program ? c.json({ program }) : c.json({ error: "Program was not found" }, 404);
  });
}

export function registerProgramRoutes(app: Hono<ApiEnv>, programs: ProgramService) {
  app.get("/productions/:licenseId/program-data", async (c) => {
    const data = await programs.exportData(c.get("actor"), c.req.param("licenseId"));
    if (!data) return c.json({ error: "Production was not found" }, 404);
    if (c.req.query("format") === "csv") {
      return new Response(toCsv(data), {
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": "attachment; filename=\"program.csv\"",
        },
      });
    }
    return c.json({ program: data });
  });

  app.put("/productions/:licenseId/program", async (c) => {
    const body = await c.req.json().catch(() => null) as { mode?: "upload" | "live"; accent?: string; font?: string } | null;
    if (body?.mode !== "upload" && body?.mode !== "live") return c.json({ error: "invalid request" }, 400);
    const program = await programs.saveProgram(c.get("actor"), c.req.param("licenseId"), { mode: body.mode, accent: body.accent, font: body.font });
    return program ? c.json({ program }) : c.json({ error: "Production was not found" }, 404);
  });

  app.post("/productions/:licenseId/program/sponsors", async (c) => {
    const body = await c.req.json().catch(() => null) as { name?: string; level?: string } | null;
    if (!body?.name) return c.json({ error: "invalid request" }, 400);
    const sponsor = await programs.addSponsor(c.get("actor"), c.req.param("licenseId"), { name: body.name, level: body.level });
    return sponsor ? c.json({ sponsor }, 201) : c.json({ error: "Production was not found" }, 404);
  });

  app.post("/productions/:licenseId/program/token", async (c) => {
    const program = await programs.rotateToken(c.get("actor"), c.req.param("licenseId"));
    return program ? c.json({ program }) : c.json({ error: "Program was not found" }, 404);
  });

  app.get("/productions/:licenseId/program/qr", async (c) => {
    const url = await programs.qrTarget(c.get("actor"), c.req.param("licenseId"), requestOrigin(c.req.raw));
    if (!url) return c.json({ error: "Program was not found" }, 404);
    const png = await QRCode.toBuffer(url, { type: "png", margin: 1, width: 512 });
    return new Response(new Uint8Array(png), { headers: { "content-type": "image/png", "content-disposition": "attachment; filename=\"program.png\"" } });
  });
}
