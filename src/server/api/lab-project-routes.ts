import { Hono } from "hono";
import { z } from "zod";
import { type ApiEnv, invalid, missingProject } from "@/server/api/hono-helpers";
import type { LabProjectService } from "@/server/projects/lab-project-service";

export function registerLabProjectRoutes(app: Hono<ApiEnv>, labProjects: LabProjectService) {
  app.get("/lab-projects", async (c) => c.json({ projects: await labProjects.list(c.get("actor")) }));

  app.post("/lab-projects/invites/accept", async (c) => {
    const parsed = z.object({ token: z.string().min(1) }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return invalid();
    return c.json(await labProjects.acceptInvite(c.get("actor"), parsed.data.token));
  });

  app.get("/lab-projects/:id", async (c) => {
    const project = await labProjects.get(c.get("actor"), c.req.param("id"));
    return project ? c.json({ project }) : missingProject();
  });

  app.post("/lab-projects/:id/invites", async (c) => {
    const parsed = z.object({ email: z.string(), role: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return invalid();
    const invite = await labProjects.invite(c.get("actor"), c.req.param("id"), parsed.data.email, parsed.data.role);
    return invite ? c.json({ invite }, 201) : missingProject();
  });
}
