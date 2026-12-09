import { Hono } from "hono";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import type { createAuditionService } from "@/server/productions/audition-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

type Env = { Variables: { actor: Actor } };
type Auditions = ReturnType<typeof createAuditionService>;

function caught(error: unknown) {
  if (error instanceof ValidationError) return Response.json({ error: error.message }, { status: 400 });
  if (error instanceof TenantScopeError) return Response.json({ error: error.message }, { status: 403 });
  throw error;
}

function missing() {
  return Response.json({ error: "Production was not found" }, { status: 404 });
}

const question = z.object({ prompt: z.string(), required: z.boolean() });

export function registerAuditionRoutes(app: Hono<Env>, auditions: Auditions) {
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
    try {
      const audition = await auditions.publish(c.get("actor"), c.req.param("licenseId"), parsed.data);
      return audition ? c.json({ audition }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/auditions/:auditionId", async (c) => {
    try {
      const audition = await auditions.readAudition(c.get("actor"), c.req.param("auditionId"));
      return audition ? c.json(audition) : missing();
    } catch (error) {
      return caught(error);
    }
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
    try {
      const application = await auditions.apply(c.get("actor"), c.req.param("auditionId"), parsed.data);
      return application ? c.json({ application }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/auditions/:auditionId/applications", async (c) => {
    try {
      const applications = await auditions.listApplications(c.get("actor"), c.req.param("auditionId"));
      return applications ? c.json({ applications }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/auditions/:auditionId/applications/:applicationId", async (c) => {
    try {
      const application = await auditions.readApplication(c.get("actor"), c.req.param("applicationId"));
      return application ? c.json({ application }) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/applications/:applicationId/notes", async (c) => {
    const parsed = z.object({ body: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    try {
      const note = await auditions.addNote(c.get("actor"), c.req.param("applicationId"), parsed.data.body);
      return note ? c.json({ note }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/productions/:licenseId/casts", async (c) => {
    try {
      const board = await auditions.board(c.get("actor"), c.req.param("licenseId"));
      return board ? c.json(board) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/productions/:licenseId/casts", async (c) => {
    const parsed = z.object({ name: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    try {
      const cast = await auditions.createCast(c.get("actor"), c.req.param("licenseId"), parsed.data);
      return cast ? c.json({ cast }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/casts/:castId/placements", async (c) => {
    const parsed = z.object({ userId: z.string(), characterId: z.string(), understudy: z.boolean() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
    try {
      const placement = await auditions.place(c.get("actor"), c.req.param("castId"), parsed.data);
      return placement ? c.json({ placement }, 201) : missing();
    } catch (error) {
      return caught(error);
    }
  });
}
