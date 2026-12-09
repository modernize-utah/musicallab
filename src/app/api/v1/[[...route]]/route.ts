import { createApi } from "@/server/api/create-api";
import { authenticateProduction, getCampaignService, getCastingService, getCatalogService, getCompanyService, getCreditService, getDemoService, getBetaService, getLabProjectService, getLicenseService, getNotesService, getPitchService, getPlanService, getPlatformService, getProjectService, getRatingService, getAssetService, getNoteService, getAuditionService, getPeopleService, getAnnouncementService, getChatService, getScheduleService, getTicketService, getScriptDeliveryService, getScriptService, getSongService, getStaffDecisionService, getVersionService, getVettingService } from "@/server/composition";

async function handle(request: Request) {
  const actor = await authenticateProduction(request);
  if (actor === "unavailable") {
    return Response.json({ error: "database is not configured" }, { status: 503 });
  }

  const app = createApi({
    authenticate: async () => actor,
    notes: getNotesService(),
    projects: getProjectService(),
    casting: getCastingService(),
    platform: getPlatformService(),
    pitches: getPitchService(),
    ratings: getRatingService(),
    decisions: getStaffDecisionService(),
    labProjects: getLabProjectService(),
    credits: getCreditService(),
    company: getCompanyService(),
    script: getScriptService(),
    songs: getSongService(),
    labNotes: getNoteService(),
    labAssets: getAssetService(),
    versions: getVersionService(),
    plans: getPlanService(),
    campaigns: getCampaignService(),
    demos: getDemoService(),
    vetting: getVettingService(),
    betas: getBetaService(),
    catalogs: getCatalogService(),
    licenses: getLicenseService(),
    deliveries: getScriptDeliveryService(),
    people: getPeopleService(),
    auditions: getAuditionService(),
    schedule: getScheduleService(),
    announcements: getAnnouncementService(),
    chat: getChatService(),
    tickets: getTicketService(),
  });
  return app.fetch(request);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
