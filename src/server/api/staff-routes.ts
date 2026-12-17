import { Hono } from "hono";
import { z } from "zod";
import { type ApiEnv, invalid, notFound } from "@/server/api/hono-helpers";
import type { StaffDecisionService } from "@/server/pitches/staff-decision-service";
import type { LabProjectService } from "@/server/projects/lab-project-service";

const decisionInput = z.object({
  score: z.number(),
  decision: z.enum(["greenlit", "rejected"]),
  tosCompliant: z.boolean(),
  comment: z.string().optional(),
});

export function registerStaffRoutes(
  app: Hono<ApiEnv>,
  decisions: StaffDecisionService,
  labProjects: LabProjectService,
) {
  app.get("/staff/pitches", async (c) => c.json({ pitches: await decisions.listQueue(c.get("actor")) }));

  app.get("/staff/pitches/:id", async (c) => {
    const pitch = await decisions.getForStaff(c.get("actor"), c.req.param("id"));
    if (!pitch) return notFound("Pitch was not found");
    return c.json({ pitch, summary: pitch.summary, decision: pitch.decision, eligible: pitch.eligible });
  });

  app.put("/staff/pitches/:id/decision", async (c) => {
    const parsed = decisionInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return invalid();
    const pitch = await decisions.save(c.get("actor"), c.req.param("id"), parsed.data);
    return c.json({ pitch, summary: pitch.summary, decision: pitch.decision, eligible: pitch.eligible });
  });

  app.post("/staff/pitches/:id/sponsor", async (c) => {
    const parsed = z.object({ projectManagerUserId: z.string().min(1) }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return invalid();
    const project = await labProjects.sponsor(c.get("actor"), c.req.param("id"), parsed.data.projectManagerUserId);
    return c.json({ project }, 201);
  });

  app.put("/staff/lab-projects/:id/project-manager", async (c) => {
    const parsed = z.object({ userId: z.string().min(1) }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return invalid();
    const project = await labProjects.replaceProjectManager(c.get("actor"), c.req.param("id"), parsed.data.userId);
    return c.json({ project });
  });
}
