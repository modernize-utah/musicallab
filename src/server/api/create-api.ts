import { Hono } from "hono";
import { z } from "zod";
import type { Actor } from "@/server/auth/actor";
import type { CastingService } from "@/server/casting/casting-service";
import type { NotesService } from "@/server/notes/notes-service";
import type { PlatformService } from "@/server/platform/platform-service";
import { MATERIAL_KINDS, type PitchService } from "@/server/pitches/pitch-service";
import type { RatingService } from "@/server/pitches/rating-service";
import type { StaffDecisionService } from "@/server/pitches/staff-decision-service";
import type { LabProjectService } from "@/server/projects/lab-project-service";
import { registerScriptRoutes } from "@/server/api/script-routes";
import { registerSongRoutes } from "@/server/api/song-routes";
import { registerProductionRoutes } from "@/server/api/production-routes";
import { registerVersionRoutes } from "@/server/api/version-routes";
import { registerPlanRoutes } from "@/server/api/plan-routes";
import { registerCampaignRoutes, registerPublicCampaignRoute } from "@/server/api/campaign-routes";
import { registerDemoRoutes } from "@/server/api/demo-routes";
import { registerBetaRoutes } from "@/server/api/beta-routes";
import { registerCatalogRoutes, registerPublicCatalogRoutes } from "@/server/api/catalog-routes";
import { registerLicenseRoutes } from "@/server/api/license-routes";
import { registerDeliveryRoutes } from "@/server/api/delivery-routes";
import { registerPeopleRoutes } from "@/server/api/people-routes";
import { registerAuditionRoutes } from "@/server/api/audition-routes";
import { registerPublicScheduleRoute, registerScheduleRoutes } from "@/server/api/schedule-routes";
import { registerAnnouncementRoutes } from "@/server/api/announcement-routes";
import { registerChatRoutes } from "@/server/api/chat-routes";
import { registerTicketRoutes } from "@/server/api/ticket-routes";
import { registerVettingRoutes } from "@/server/api/vetting-routes";
import type { DemoService } from "@/server/demo/demo-package-service";
import type { BetaService } from "@/server/beta/beta-package-service";
import type { CatalogService } from "@/server/catalog/catalog-service";
import type { LicenseService } from "@/server/license/license-service";
import type { ScriptDeliveryService } from "@/server/productions/script-delivery-service";
import type { createPeopleService } from "@/server/productions/people-service";
import type { createAuditionService } from "@/server/productions/audition-service";
import type { createScheduleService } from "@/server/productions/schedule-service";
import type { createAnnouncementService } from "@/server/productions/announcement-service";
import type { createChatService } from "@/server/productions/chat-service";
import type { createTicketService } from "@/server/tickets/ticket-service";
import type { VettingService } from "@/server/vetting/vetting-service";
import type { PlanService } from "@/server/planning/plan-service";
import type { CampaignService } from "@/server/planning/campaign-service";
import type { CompanyService } from "@/server/script/company-service";
import type { CreditService } from "@/server/script/credit-service";
import type { ScriptService } from "@/server/script/script-service";
import type { AssetService } from "@/server/script/asset-service";
import type { NoteService } from "@/server/script/note-service";
import type { SongService } from "@/server/script/song-service";
import type { VersionService } from "@/server/script/version-service";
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

const pitchText = z.object({
  title: z.string().optional(),
  premise: z.string().optional(),
  outline: z.string().optional(),
  storyline: z.string().optional(),
  slug: z.string().optional(),
});

const materialInput = z.object({
  kind: z.enum(MATERIAL_KINDS),
  title: z.string().optional(),
  body: z.string().optional(),
  url: z.string().optional(),
  pathname: z.string().optional(),
  contentType: z.string().optional(),
});

function caught(error: unknown) {
  const response = fail(error);
  if (response) {
    return response;
  }
  throw error;
}

export function createApi(deps: {
  authenticate: (request: Request) => Promise<Actor | null>;
  notes: NotesService;
  projects: ProjectService;
  casting: CastingService;
  platform: PlatformService;
  pitches: PitchService;
  ratings: RatingService;
  decisions: StaffDecisionService;
  labProjects: LabProjectService;
  credits: CreditService;
  company: CompanyService;
  script: ScriptService;
  songs: SongService;
  labNotes: NoteService;
  labAssets: AssetService;
  versions: VersionService;
  plans: PlanService;
  campaigns: CampaignService;
  demos: DemoService;
  vetting: VettingService;
  betas: BetaService;
  catalogs: CatalogService;
  licenses: LicenseService;
  deliveries: ScriptDeliveryService;
  people: ReturnType<typeof createPeopleService>;
  auditions: ReturnType<typeof createAuditionService>;
  schedule: ReturnType<typeof createScheduleService>;
  announcements: ReturnType<typeof createAnnouncementService>;
  chat: ReturnType<typeof createChatService>;
  tickets: ReturnType<typeof createTicketService>;
}) {
  const app = new Hono<ApiEnv>().basePath("/api/v1");

  app.get("/pitches/published", async (c) => {
    try {
      return c.json({ pitches: await deps.pitches.listPublished() });
    } catch (error) {
      return caught(error);
    }
  });

  registerPublicCampaignRoute(app, deps.campaigns);
  registerPublicCatalogRoutes(app, deps.catalogs);
  registerPublicScheduleRoute(app, deps.schedule);

  app.get("/pitches/:id/rating-summary", async (c) => {
    try {
      return c.json({ summary: await deps.ratings.summary(c.req.param("id")) });
    } catch (error) {
      return caught(error);
    }
  });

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

  app.post("/pitches", async (c) => {
    const parsed = z.object({ title: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: "invalid request" }, 400);
    }
    try {
      const pitch = await deps.pitches.create(c.get("actor"), parsed.data);
      return c.json({ pitch }, 201);
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/pitches", async (c) => {
    try {
      return c.json({ pitches: await deps.pitches.list(c.get("actor")) });
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/pitches/:id", async (c) => {
    try {
      const pitch = await deps.pitches.get(c.get("actor"), c.req.param("id"));
      if (!pitch) {
        return c.json({ error: "Pitch was not found" }, 404);
      }
      return c.json({ pitch });
    } catch (error) {
      return caught(error);
    }
  });

  app.patch("/pitches/:id", async (c) => {
    const parsed = pitchText.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: "invalid request" }, 400);
    }
    try {
      const pitch = await deps.pitches.update(c.get("actor"), c.req.param("id"), parsed.data);
      return c.json({ pitch });
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/pitches/:id/materials", async (c) => {
    const parsed = materialInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: "invalid request" }, 400);
    }
    try {
      const pitch = await deps.pitches.addMaterial(c.get("actor"), c.req.param("id"), parsed.data);
      return c.json({ pitch }, 201);
    } catch (error) {
      return caught(error);
    }
  });

  app.delete("/pitches/:id/materials/:materialId", async (c) => {
    try {
      const pitch = await deps.pitches.removeMaterial(c.get("actor"), c.req.param("id"), c.req.param("materialId"));
      return c.json({ pitch });
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/pitches/:id/publish", async (c) => {
    try {
      const pitch = await deps.pitches.publish(c.get("actor"), c.req.param("id"));
      return c.json({ pitch });
    } catch (error) {
      return caught(error);
    }
  });

  app.put("/pitches/:id/rating", async (c) => {
    const parsed = z.object({ score: z.number() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: "invalid request" }, 400);
    }
    try {
      const summary = await deps.ratings.rate(c.get("actor"), c.req.param("id"), parsed.data.score);
      return c.json({ summary });
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/staff/pitches", async (c) => {
    try {
      return c.json({ pitches: await deps.decisions.listQueue(c.get("actor")) });
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/staff/pitches/:id", async (c) => {
    try {
      const pitch = await deps.decisions.getForStaff(c.get("actor"), c.req.param("id"));
      if (!pitch) {
        return c.json({ error: "Pitch was not found" }, 404);
      }
      return c.json({ pitch, summary: pitch.summary, decision: pitch.decision, eligible: pitch.eligible });
    } catch (error) {
      return caught(error);
    }
  });

  app.put("/staff/pitches/:id/decision", async (c) => {
    const parsed = z
      .object({
        score: z.number(),
        decision: z.enum(["greenlit", "rejected"]),
        tosCompliant: z.boolean(),
        comment: z.string().optional(),
      })
      .safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: "invalid request" }, 400);
    }
    try {
      const pitch = await deps.decisions.save(c.get("actor"), c.req.param("id"), parsed.data);
      return c.json({ pitch, summary: pitch.summary, decision: pitch.decision, eligible: pitch.eligible });
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/staff/pitches/:id/sponsor", async (c) => {
    const parsed = z.object({ projectManagerUserId: z.string().min(1) }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: "invalid request" }, 400);
    }
    try {
      const project = await deps.labProjects.sponsor(c.get("actor"), c.req.param("id"), parsed.data.projectManagerUserId);
      return c.json({ project }, 201);
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/lab-projects", async (c) => {
    try {
      return c.json({ projects: await deps.labProjects.list(c.get("actor")) });
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/invites/accept", async (c) => {
    const parsed = z.object({ token: z.string().min(1) }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: "invalid request" }, 400);
    }
    try {
      const result = await deps.labProjects.acceptInvite(c.get("actor"), parsed.data.token);
      return c.json(result);
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/lab-projects/:id", async (c) => {
    try {
      const project = await deps.labProjects.get(c.get("actor"), c.req.param("id"));
      if (!project) {
        return c.json({ error: "Project was not found" }, 404);
      }
      return c.json({ project });
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/invites", async (c) => {
    const parsed = z.object({ email: z.string(), role: z.string() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: "invalid request" }, 400);
    }
    try {
      const invite = await deps.labProjects.invite(c.get("actor"), c.req.param("id"), parsed.data.email, parsed.data.role);
      if (!invite) {
        return c.json({ error: "Project was not found" }, 404);
      }
      return c.json({ invite }, 201);
    } catch (error) {
      return caught(error);
    }
  });

  app.put("/staff/lab-projects/:id/project-manager", async (c) => {
    const parsed = z.object({ userId: z.string().min(1) }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: "invalid request" }, 400);
    }
    try {
      const project = await deps.labProjects.replaceProjectManager(c.get("actor"), c.req.param("id"), parsed.data.userId);
      return c.json({ project });
    } catch (error) {
      return caught(error);
    }
  });

  app.get("/lab-projects/:id/credits", async (c) => {
    try {
      const credits = await deps.credits.list(c.get("actor"), c.req.param("id"));
      if (!credits) return c.json({ error: "Project was not found" }, 404);
      return c.json({ credits });
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/lab-projects/:id/credits", async (c) => {
    const parsed = z.object({ kind: z.string(), name: z.string(), userId: z.string().nullable().optional(), detail: z.string().optional(), position: z.number().optional() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const credit = await deps.credits.create(c.get("actor"), c.req.param("id"), parsed.data);
      if (!credit) return c.json({ error: "Project was not found" }, 404);
      return c.json({ credit }, 201);
    } catch (error) {
      return caught(error);
    }
  });

  app.patch("/lab-projects/:id/credits/:creditId", async (c) => {
    const parsed = z.object({ kind: z.string().optional(), name: z.string().optional(), userId: z.string().nullable().optional(), detail: z.string().optional(), position: z.number().optional() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: "invalid request" }, 400);
    try {
      const credit = await deps.credits.update(c.get("actor"), c.req.param("id"), c.req.param("creditId"), parsed.data);
      if (!credit) return c.json({ error: "Credit was not found" }, 404);
      return c.json({ credit });
    } catch (error) {
      return caught(error);
    }
  });

  app.delete("/lab-projects/:id/credits/:creditId", async (c) => {
    try {
      const credit = await deps.credits.remove(c.get("actor"), c.req.param("id"), c.req.param("creditId"));
      if (!credit) return c.json({ error: "Credit was not found" }, 404);
      return c.body(null, 204);
    } catch (error) {
      return caught(error);
    }
  });

  const named = {
    characters: {
      list: deps.company.listCharacters,
      create: deps.company.createCharacter,
      update: deps.company.updateCharacter,
      remove: deps.company.deleteCharacter,
    },
    ensembles: {
      list: deps.company.listEnsembles,
      create: deps.company.createEnsemble,
      update: deps.company.updateEnsemble,
      remove: deps.company.deleteEnsemble,
    },
    locations: {
      list: deps.company.listLocations,
      create: deps.company.createLocation,
      update: deps.company.updateLocation,
      remove: deps.company.deleteLocation,
    },
  } as const;

  for (const [segment, methods] of Object.entries(named)) {
    app.get(`/lab-projects/:id/${segment}`, async (c) => {
      try {
        const rows = await methods.list(c.get("actor"), c.req.param("id"));
        if (!rows) return c.json({ error: "Project was not found" }, 404);
        return c.json({ [segment]: rows });
      } catch (error) {
        return caught(error);
      }
    });
    app.post(`/lab-projects/:id/${segment}`, async (c) => {
      const parsed = z.object({ name: z.string(), description: z.string().optional() }).safeParse(await c.req.json().catch(() => null));
      if (!parsed.success) return c.json({ error: "invalid request" }, 400);
      try {
        const row = await methods.create(c.get("actor"), c.req.param("id"), parsed.data);
        if (!row) return c.json({ error: "Project was not found" }, 404);
        return c.json({ [segment.slice(0, -1)]: row }, 201);
      } catch (error) {
        return caught(error);
      }
    });
    app.patch(`/lab-projects/:id/${segment}/:rowId`, async (c) => {
      const parsed = z.object({ name: z.string().optional(), description: z.string().optional() }).safeParse(await c.req.json().catch(() => null));
      if (!parsed.success) return c.json({ error: "invalid request" }, 400);
      try {
        const row = await methods.update(c.get("actor"), c.req.param("id"), c.req.param("rowId"), parsed.data);
        if (!row) return c.json({ error: "That record was not found" }, 404);
        return c.json({ [segment.slice(0, -1)]: row });
      } catch (error) {
        return caught(error);
      }
    });
    app.delete(`/lab-projects/:id/${segment}/:rowId`, async (c) => {
      try {
        const row = await methods.remove(c.get("actor"), c.req.param("id"), c.req.param("rowId"));
        if (!row) return c.json({ error: "That record was not found" }, 404);
        return c.body(null, 204);
      } catch (error) {
        return caught(error);
      }
    });
  }

  app.put("/platform/rating-thresholds", async (c) => {
    const parsed = z.object({ minRatings: z.number(), minAverage: z.number() }).safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json({ error: "invalid request" }, 400);
    }
    try {
      const thresholds = await deps.ratings.updateThresholds(c.get("actor"), parsed.data);
      return c.json({ thresholds });
    } catch (error) {
      return caught(error);
    }
  });

  app.post("/pitches/:id/unpublish", async (c) => {
    try {
      const pitch = await deps.pitches.unpublish(c.get("actor"), c.req.param("id"));
      return c.json({ pitch });
    } catch (error) {
      return caught(error);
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

  registerScriptRoutes(app, deps.script);
  registerSongRoutes(app, deps.songs);
  registerProductionRoutes(app, deps.labNotes, deps.labAssets);
  registerVersionRoutes(app, deps.versions);
  registerPlanRoutes(app, deps.plans);
  registerCampaignRoutes(app, deps.campaigns);
  registerDemoRoutes(app, deps.demos);
  registerVettingRoutes(app, deps.vetting);
  registerBetaRoutes(app, deps.betas);
  registerCatalogRoutes(app, deps.catalogs);
  registerLicenseRoutes(app, deps.licenses);
  registerDeliveryRoutes(app, deps.deliveries);
  registerPeopleRoutes(app, deps.people);
  registerAuditionRoutes(app, deps.auditions);
  registerScheduleRoutes(app, deps.schedule);
  registerAnnouncementRoutes(app, deps.announcements);
  registerChatRoutes(app, deps.chat);
  registerTicketRoutes(app, deps.tickets);

  return app;
}
