import { Hono } from "hono";
import { z } from "zod";
import type { AuditionService } from "@/server/productions/audition-service";
import { type ApiEnv, missingProduction } from "@/server/api/hono-helpers";

const question = z.object({ prompt: z.string(), required: z.boolean() });

export function registerAuditionRoutes(app: Hono<ApiEnv>, auditions: AuditionService) {
  app.post("/productions/:licenseId/auditions", async (c) => {
    const parsed = z
      .object({
        title: z.string(),
        opensAt: z.string(),
        closesAt: z.string(),
        videoAllowed: z.boolean(),
        questions: z.array(question),
      })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    const audition = await auditions.publish(c.get("actor"), c.req.param("licenseId"), parsed.data);
    return audition ? c.json({ audition }, 201) : missingProduction();
  });

  app.get("/auditions/:auditionId", async (c) => {
    const audition = await auditions.readAudition(c.get("actor"), c.req.param("auditionId"));
    return audition ? c.json(audition) : missingProduction();
  });

  app.post("/auditions/:auditionId/applications", async (c) => {
    const parsed = z
      .object({
        applicationId: z.string().optional(),
        answers: z.array(z.object({ questionId: z.string(), body: z.string() })),
        videoPathname: z.string().optional(),
      })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    const application = await auditions.apply(c.get("actor"), c.req.param("auditionId"), parsed.data);
    return application ? c.json({ application }, 201) : missingProduction();
  });

  app.get("/auditions/:auditionId/applications", async (c) => {
    const applications = await auditions.listApplications(c.get("actor"), c.req.param("auditionId"));
    return applications ? c.json({ applications }) : missingProduction();
  });

  app.get("/auditions/:auditionId/applications/:applicationId", async (c) => {
    const application = await auditions.readApplication(c.get("actor"), c.req.param("applicationId"));
    return application ? c.json({ application }) : missingProduction();
  });

  app.post("/applications/:applicationId/notes", async (c) => {
    const parsed = z.object({ body: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    const note = await auditions.addNote(c.get("actor"), c.req.param("applicationId"), parsed.data.body);
    return note ? c.json({ note }, 201) : missingProduction();
  });

  app.get("/productions/:licenseId/casts", async (c) => {
    const board = await auditions.board(c.get("actor"), c.req.param("licenseId"));
    return board ? c.json(board) : missingProduction();
  });

  app.post("/productions/:licenseId/casts", async (c) => {
    const parsed = z.object({ name: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    const cast = await auditions.createCast(c.get("actor"), c.req.param("licenseId"), parsed.data);
    return cast ? c.json({ cast }, 201) : missingProduction();
  });

  app.post("/casts/:castId/placements", async (c) => {
    const parsed = z.object({ userId: z.string(), characterId: z.string(), understudy: z.boolean() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    const placement = await auditions.place(c.get("actor"), c.req.param("castId"), parsed.data);
    return placement ? c.json({ placement }, 201) : missingProduction();
  });
}
