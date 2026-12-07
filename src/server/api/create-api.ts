import { Hono } from "hono";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import type { CastingService } from "@/server/casting/casting-service";
import type { NotesService } from "@/server/notes/notes-service";
import type { PlatformService } from "@/server/platform/platform-service";
import type { ProjectService } from "@/server/projects/project-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

type ApiEnv = {
  Variables: {
    actor: Actor;
  };
};

const noteInput = z.object({
  title: z.string(),
  body: z.string().default(""),
});

const projectInput = z.object({
  title: z.string(),
  summary: z.string().optional(),
  slug: z.string().optional(),
  organizationId: z.string().nullable().optional(),
});

function fail(error: unknown): Response | null {
  if (error instanceof ValidationError) {
    return Response.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof TenantScopeError) {
    return Response.json({ error: error.message }, { status: 403 });
  }
  return null;
}

const staffInput = z.object({
  userId: z.string().min(1),
});

export function createApi(deps: {
  authenticate: (request: Request) => Promise<Actor | null>;
  notes: NotesService;
  projects: ProjectService;
  casting: CastingService;
  platform: PlatformService;
}) {
  const app = new Hono<ApiEnv>().basePath("/api/v1");

  app.use("*", async (c, next) => {
    const actor = await deps.authenticate(c.req.raw);
    if (!actor) {
      return c.json({ error: "unauthorized" }, 401);
    }
    c.set("actor", actor);
    await next();
  });

  app.get("/platform/me", async (c) => {
    try {
      return c.json(await deps.platform.me(c.get("actor")));
    } catch (error) {
      const response = fail(error);
      if (response) {
        return response;
      }
      throw error;
    }
  });

  app.post("/platform/staff", async (c) => {
    const parsed = staffInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: "invalid request" }, 400);
    }
    try {
      const granted = await deps.platform.grantStaff(c.get("actor"), parsed.data.userId);
      return c.json(granted, 201);
    } catch (error) {
      const response = fail(error);
      if (response) {
        return response;
      }
      throw error;
    }
  });

  app.get("/notes", async (c) => c.json({ notes: await deps.notes.list(c.get("actor")) }));

  app.post("/notes", async (c) => {
    const parsed = noteInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: "invalid request" }, 400);
    }
    try {
      const note = await deps.notes.create(c.get("actor"), parsed.data);
      return c.json({ note }, 201);
    } catch (error) {
      const response = fail(error);
      if (response) {
        return response;
      }
      throw error;
    }
  });

  app.get("/projects", async (c) => c.json({ projects: await deps.projects.list(c.get("actor")) }));

  app.post("/projects", async (c) => {
    const parsed = projectInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: "invalid request" }, 400);
    }
    try {
      const project = await deps.projects.create(c.get("actor"), parsed.data);
      return c.json({ project }, 201);
    } catch (error) {
      const response = fail(error);
      if (response) {
        return response;
      }
      throw error;
    }
  });

  app.get("/projects/:projectId/needs", async (c) => {
    const needs = await deps.casting.listNeeds(c.get("actor"), c.req.param("projectId"));
    return c.json({ needs });
  });

  app.get("/projects/:projectId/proposals", async (c) => {
    try {
      const proposals = await deps.casting.listProposals(c.get("actor"), c.req.param("projectId"));
      return c.json({ proposals });
    } catch (error) {
      const response = fail(error);
      if (response) {
        return response;
      }
      throw error;
    }
  });

  app.post("/proposals/:proposalId/accept", async (c) => {
    const body = z.object({ comment: z.string().optional() }).safeParse(await c.req.json().catch(() => ({})));
    try {
      const proposal = await deps.casting.accept(c.get("actor"), c.req.param("proposalId"), body.success ? body.data.comment : "");
      return c.json({ proposal });
    } catch (error) {
      const response = fail(error);
      if (response) {
        return response;
      }
      throw error;
    }
  });

  app.post("/proposals/:proposalId/decline", async (c) => {
    const body = z.object({ comment: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!body.success) {
      return c.json({ error: "invalid request" }, 400);
    }
    try {
      const proposal = await deps.casting.decline(c.get("actor"), c.req.param("proposalId"), body.data.comment);
      return c.json({ proposal });
    } catch (error) {
      const response = fail(error);
      if (response) {
        return response;
      }
      throw error;
    }
  });

  return app;
}
