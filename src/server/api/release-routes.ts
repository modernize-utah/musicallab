import { Hono } from "hono";
import type { PacketComments, ReleaseService } from "@/server/release/release-service";
import { type ApiEnv } from "@/server/api/hono-helpers";

export function registerReleaseRoutes(app: Hono<ApiEnv>, release: ReleaseService) {
  app.put("/lab-projects/:id/feedback-requirements", async (c) => {
    const body = (await c.req.json().catch(() => null)) as { instructions?: string } | null;
    if (typeof body?.instructions !== "string") return c.json({ error: "invalid request" }, 400);
    const requirements = await release.saveRequirements(c.get("actor"), c.req.param("id"), body.instructions);
    return requirements ? c.json({ requirements }) : c.json({ error: "Project was not found" }, 404);
  });

  app.get("/lab-projects/:id/feedback", async (c) => {
    const packets = await release.listPackets(c.get("actor"), c.req.param("id"));
    return packets ? c.json({ packets }) : c.json({ error: "Project was not found" }, 404);
  });

  app.get("/lab-projects/:id/polish", async (c) => {
    const polish = await release.polishBoard(c.get("actor"), c.req.param("id"));
    return polish ? c.json({ polish }) : c.json({ error: "Project was not found" }, 404);
  });

  app.post("/productions/:licenseId/feedback", async (c) => {
    const body = (await c.req.json().catch(() => null)) as { overall?: string; comments?: PacketComments } | null;
    const packet = await release.submitPacket(c.get("actor"), c.req.param("licenseId"), body ?? {});
    return packet ? c.json({ packet }, 201) : c.json({ error: "Production was not found" }, 404);
  });

  app.get("/productions/:licenseId/feedback", async (c) => {
    const feedback = await release.packetForm(c.get("actor"), c.req.param("licenseId"));
    return feedback ? c.json({ feedback }) : c.json({ error: "Production was not found" }, 404);
  });

  app.post("/lab-projects/:id/enter-polish", async (c) => {
    const project = await release.enterPolish(c.get("actor"), c.req.param("id"));
    return project ? c.json({ project }) : c.json({ error: "Project was not found" }, 404);
  });

  app.put("/lab-projects/:id/marks", async (c) => {
    const body = (await c.req.json().catch(() => null)) as { targetType?: string; targetId?: string; mark?: string; note?: string } | null;
    const mark = await release.setMark(c.get("actor"), c.req.param("id"), body ?? {});
    return mark ? c.json({ mark }) : c.json({ error: "Project was not found" }, 404);
  });

  app.post("/lab-projects/:id/marks/confirm", async (c) => {
    const confirmation = await release.confirmMarks(c.get("actor"), c.req.param("id"));
    return confirmation ? c.json({ confirmation }) : c.json({ error: "Project was not found" }, 404);
  });

  app.post("/lab-projects/:id/release", async (c) => {
    const releaseResult = await release.release(c.get("actor"), c.req.param("id"));
    return releaseResult ? c.json({ release: releaseResult }) : c.json({ error: "Project was not found" }, 404);
  });
}
