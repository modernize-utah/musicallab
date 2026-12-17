import "server-only";
import type { ServiceDeps } from "@/server/service-deps";
import * as lab from "@/server/composition/lab";
import * as platform from "@/server/composition/platform";
import * as productions from "@/server/composition/productions";

export * from "@/server/composition/lab";
export * from "@/server/composition/platform";
export * from "@/server/composition/productions";

/** Every service, wired to the database, for the Hono API and the MCP server. */
export function getServiceDeps(): ServiceDeps {
  return {
    notes: platform.getNotesService(),
    platform: platform.getPlatformService(),
    pitches: platform.getPitchService(),
    ratings: platform.getRatingService(),
    decisions: platform.getStaffDecisionService(),
    labProjects: lab.getLabProjectService(),
    credits: lab.getCreditService(),
    company: lab.getCompanyService(),
    script: lab.getScriptService(),
    songs: lab.getSongService(),
    labNotes: lab.getNoteService(),
    labAssets: lab.getAssetService(),
    versions: lab.getVersionService(),
    plans: lab.getPlanService(),
    campaigns: lab.getCampaignService(),
    demos: lab.getDemoService(),
    vetting: lab.getVettingService(),
    betas: lab.getBetaService(),
    catalogs: lab.getCatalogService(),
    release: lab.getReleaseService(),
    licenses: productions.getLicenseService(),
    deliveries: productions.getScriptDeliveryService(),
    people: productions.getPeopleService(),
    auditions: productions.getAuditionService(),
    schedule: productions.getScheduleService(),
    announcements: productions.getAnnouncementService(),
    chat: productions.getChatService(),
    tickets: productions.getTicketService(),
    seating: productions.getSeatingService(),
    payments: productions.getPaymentService(),
    programs: productions.getProgramService(),
  };
}
