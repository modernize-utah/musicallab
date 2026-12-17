import { Hono } from "hono";
import type { Actor } from "@/server/auth/actor";
import { type ApiEnv, apiErrorHandler } from "@/server/api/hono-helpers";
import type { ServiceDeps } from "@/server/service-deps";
import { registerAnnouncementRoutes } from "@/server/api/announcement-routes";
import { registerAuditionRoutes } from "@/server/api/audition-routes";
import { registerBetaRoutes } from "@/server/api/beta-routes";
import { registerCampaignRoutes, registerPublicCampaignRoute } from "@/server/api/campaign-routes";
import { registerCatalogRoutes, registerPublicCatalogRoutes } from "@/server/api/catalog-routes";
import { registerChatRoutes } from "@/server/api/chat-routes";
import { registerCompanyRoutes, registerCreditRoutes } from "@/server/api/credit-routes";
import { registerDeliveryRoutes } from "@/server/api/delivery-routes";
import { registerDemoRoutes } from "@/server/api/demo-routes";
import { registerLabProjectRoutes } from "@/server/api/lab-project-routes";
import { registerLicenseRoutes } from "@/server/api/license-routes";
import { registerPaymentRoutes, registerPublicPaymentRoutes } from "@/server/api/payment-routes";
import { registerPeopleRoutes } from "@/server/api/people-routes";
import { registerPitchRoutes, registerPublicPitchRoutes } from "@/server/api/pitch-routes";
import { registerPlanRoutes } from "@/server/api/plan-routes";
import { registerNoteRoutes, registerPlatformRoutes } from "@/server/api/platform-routes";
import { registerProductionRoutes } from "@/server/api/production-routes";
import { registerProgramRoutes, registerPublicProgramRoutes } from "@/server/api/program-routes";
import { registerReleaseRoutes } from "@/server/api/release-routes";
import { registerPublicScheduleRoute, registerScheduleRoutes } from "@/server/api/schedule-routes";
import { registerScriptRoutes } from "@/server/api/script-routes";
import { registerSeatingRoutes } from "@/server/api/seating-routes";
import { registerSongRoutes } from "@/server/api/song-routes";
import { registerStaffRoutes } from "@/server/api/staff-routes";
import { registerTicketRoutes } from "@/server/api/ticket-routes";
import { registerVersionRoutes } from "@/server/api/version-routes";
import { registerVettingRoutes } from "@/server/api/vetting-routes";
export type ApiDeps = ServiceDeps & {
  authenticate: (request: Request) => Promise<Actor | null>;
};

export function createApi(deps: ApiDeps) {
  const app = new Hono<ApiEnv>().basePath("/api/v1");

  app.onError(apiErrorHandler);

  registerPublicPitchRoutes(app, deps.pitches, deps.ratings);
  registerPublicCampaignRoute(app, deps.campaigns);
  registerPublicCatalogRoutes(app, deps.catalogs);
  registerPublicScheduleRoute(app, deps.schedule);
  registerPublicPaymentRoutes(app, deps.payments);
  registerPublicProgramRoutes(app, deps.programs);

  app.use("*", async (c, next) => {
    const actor = await deps.authenticate(c.req.raw);
    if (!actor) {
      return c.json({ error: "unauthorized" }, 401);
    }
    c.set("actor", actor);
    await next();
  });

  registerPlatformRoutes(app, deps.platform, deps.ratings);
  registerPitchRoutes(app, deps.pitches, deps.ratings);
  registerStaffRoutes(app, deps.decisions, deps.labProjects);
  registerLabProjectRoutes(app, deps.labProjects);
  registerCreditRoutes(app, deps.credits);
  registerCompanyRoutes(app, deps.company);
  registerNoteRoutes(app, deps.notes);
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
  registerSeatingRoutes(app, deps.seating);
  registerPaymentRoutes(app, deps.payments);
  registerProgramRoutes(app, deps.programs);
  registerReleaseRoutes(app, deps.release);

  return app;
}
