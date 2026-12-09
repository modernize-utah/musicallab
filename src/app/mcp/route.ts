import { createMcpHandler } from "@modelcontextprotocol/server";
import { authenticateProduction, getAssetService, getBetaService, getCampaignService, getCastingService, getCatalogService, getCompanyService, getCreditService, getDemoService, getLabProjectService, getLicenseService, getNoteService, getNotesService, getPitchService, getPlanService, getPlatformService, getProjectService, getRatingService, getAuditionService, getPeopleService, getAnnouncementService, getChatService, getScheduleService, getTicketService, getScriptDeliveryService, getScriptService, getSongService, getStaffDecisionService, getVersionService, getVettingService } from "@/server/composition";
import { createNotesServer } from "@/server/mcp/create-notes-server";

async function handle(request: Request) {
  const actor = await authenticateProduction(request);
  if (actor === "unavailable") {
    return Response.json({ error: "database is not configured" }, { status: 503 });
  }
  if (!actor) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const handler = createMcpHandler(() =>
    createNotesServer(actor, getNotesService(), getProjectService(), getCastingService(), getPlatformService(), getPitchService(), getRatingService(), getStaffDecisionService(), getLabProjectService(), getCreditService(), getCompanyService(), getScriptService(), getSongService(), getNoteService(), getAssetService(), getVersionService(), getPlanService(), getCampaignService(), getDemoService(), getVettingService(), getBetaService(), getCatalogService(), getLicenseService(), getScriptDeliveryService(), getPeopleService(), getAuditionService(), getScheduleService(), getAnnouncementService(), getChatService(), getTicketService()),
  );
  return handler.fetch(request, {
    authInfo: {
      token: "verified",
      clientId: actor.userId ?? actor.tenantId ?? "api-key",
      scopes: ["notes:read", "notes:write"],
      extra: { tenantId: actor.tenantId, method: actor.method },
    },
  });
}

export const GET = handle;
export const POST = handle;
export const DELETE = handle;
