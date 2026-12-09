import { authenticateRequest } from "@/server/auth/authenticate";
import type { Actor } from "@/server/auth/actor";
import { createCastingService } from "@/server/casting/casting-service";
import { communityRepository } from "@/server/db/community-repository";
import { hasDatabase } from "@/server/db/client";
import { castingRepository, contentRepository, messageRepository, profileRepository, projectRepository } from "@/server/db/product-repository";
import { findActiveApiKey, findPublicBrand, listTenantNotes, createTenantNote, readBrand, writeBrand } from "@/server/db/records";
import { createCommunityService } from "@/server/communities/community-service";
import { createContentService } from "@/server/content/content-service";
import { sendAppEmail } from "@/server/mail";
import { createMessageService } from "@/server/messages/message-service";
import { createNotesService } from "@/server/notes/notes-service";
import { pitchRepository } from "@/server/db/pitch-repository";
import { ratingRepository } from "@/server/db/rating-repository";
import { labProjectRepository } from "@/server/db/lab-project-repository";
import { companyRepository, creditRepository } from "@/server/db/script-repository";
import { scriptStructureRepository } from "@/server/db/script-structure-repository";
import { songRepository } from "@/server/db/song-repository";
import { assetRepository, noteRepository } from "@/server/db/production-repository";
import { versionRepository } from "@/server/db/version-repository";
import { planRepository } from "@/server/db/plan-repository";
import { campaignRepository } from "@/server/db/campaign-repository";
import { createPlanService } from "@/server/planning/plan-service";
import { createCampaignService } from "@/server/planning/campaign-service";
import { demoRepository } from "@/server/db/demo-repository";
import { createDemoPackageService } from "@/server/demo/demo-package-service";
import { betaRepository } from "@/server/db/beta-repository";
import { createBetaPackageService } from "@/server/beta/beta-package-service";
import { catalogRepository } from "@/server/db/catalog-repository";
import { createCatalogService } from "@/server/catalog/catalog-service";
import { licenseRepository } from "@/server/db/license-repository";
import { scriptDeliveryRepository } from "@/server/db/script-delivery-repository";
import { peopleRepository } from "@/server/db/people-repository";
import { auditionRepository } from "@/server/db/audition-repository";
import { scheduleRepository } from "@/server/db/schedule-repository";
import { announcementRepository } from "@/server/db/announcement-repository";
import { chatRepository } from "@/server/db/chat-repository";
import { ticketRepository } from "@/server/db/ticket-repository";
import { createLicenseService } from "@/server/license/license-service";
import { createScriptDeliveryService } from "@/server/productions/script-delivery-service";
import { createPeopleService } from "@/server/productions/people-service";
import { createAuditionService } from "@/server/productions/audition-service";
import { createScheduleService } from "@/server/productions/schedule-service";
import { createAnnouncementService } from "@/server/productions/announcement-service";
import { createChatService } from "@/server/productions/chat-service";
import { createTicketService } from "@/server/tickets/ticket-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";
import { vettingRepository } from "@/server/db/vetting-repository";
import { createVettingService } from "@/server/vetting/vetting-service";
import { createId } from "@/server/db/scoped";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { deleteLabAssetBlob } from "@/server/files/blob-store";
import { staffDecisionRepository } from "@/server/db/staff-decision-repository";
import { platformRepository } from "@/server/db/platform-repository";
import { createPitchService } from "@/server/pitches/pitch-service";
import { createRatingService } from "@/server/pitches/rating-service";
import { createStaffDecisionService } from "@/server/pitches/staff-decision-service";
import { createPlatformService } from "@/server/platform/platform-service";
import { createProfileService } from "@/server/profile/profile-service";
import { createLabProjectService } from "@/server/projects/lab-project-service";
import { createScriptGate } from "@/server/script/access";
import { createCompanyService } from "@/server/script/company-service";
import { createCreditService } from "@/server/script/credit-service";
import { createScriptService } from "@/server/script/script-service";
import { createSongService } from "@/server/script/song-service";
import { createAssetService } from "@/server/script/asset-service";
import { createNoteService } from "@/server/script/note-service";
import { createVersionService } from "@/server/script/version-service";
import { createProjectService } from "@/server/projects/project-service";
import type { TenantBrand } from "@/lib/brand";

export async function authenticateProduction(request: Request): Promise<Actor | "unavailable" | null> {
  if (!hasDatabase()) {
    return "unavailable";
  }
  return authenticateRequest(request, { findApiKey: findActiveApiKey });
}

export function getNotesService() {
  return createNotesService({ list: listTenantNotes, create: createTenantNote });
}

export function getCommunityService() {
  return createCommunityService(communityRepository(), { send: sendAppEmail }, process.env.NEXT_PUBLIC_APP_URL);
}

export function getProjectService() {
  return createProjectService(projectRepository());
}

export function getContentService() {
  return createContentService(contentRepository());
}

export function getCastingService() {
  return createCastingService(castingRepository());
}

export function getMessageService() {
  return createMessageService(messageRepository(), { send: sendAppEmail });
}

export function getProfileService() {
  return createProfileService(profileRepository());
}

export function getPlatformService() {
  return createPlatformService(platformRepository());
}

export function getPitchService() {
  return createPitchService(pitchRepository());
}

export function getRatingService() {
  return createRatingService(ratingRepository());
}

export function getStaffDecisionService() {
  return createStaffDecisionService(staffDecisionRepository(), getPlatformService());
}

function scriptGate() {
  const projects = labProjectRepository();
  return createScriptGate(projects, (actor) => getPlatformService().requireStaff(actor));
}

export function getCreditService() {
  return createCreditService(creditRepository(), scriptGate());
}

export function getPlanService() {
  const projects = labProjectRepository();
  return createPlanService(planRepository(), scriptGate(), (userId) => projects.rolesForUser(userId), (actor) => getPlatformService().requireStaff(actor));
}

export function getCampaignService() {
  const projects = labProjectRepository();
  return createCampaignService(
    campaignRepository(),
    scriptGate(),
    (userId) => projects.rolesForUser(userId),
    (actor) => getPlatformService().requireStaff(actor),
  );
}

export function getDemoService() {
  const projects = labProjectRepository();
  return createDemoPackageService(
    demoRepository(),
    scriptGate(),
    (userId) => projects.rolesForUser(userId),
    deleteLabAssetBlob,
  );
}

export function getBetaService() {
  const projects = labProjectRepository();
  return createBetaPackageService(
    betaRepository(),
    scriptGate(),
    (userId) => projects.rolesForUser(userId),
    deleteLabAssetBlob,
  );
}

export function getCatalogService() {
  const projects = labProjectRepository();
  return createCatalogService(catalogRepository(), scriptGate(), (userId) => projects.rolesForUser(userId));
}

async function actorIsStaff(actor: Actor) {
  try {
    await getPlatformService().requireStaff(actor);
    return true;
  } catch (error) {
    if (error instanceof TenantScopeError || error instanceof ValidationError) return false;
    throw error;
  }
}

export function getLicenseService() {
  return createLicenseService(licenseRepository(), (actor) => getPlatformService().ensureMember(actor), actorIsStaff);
}

export function getScriptDeliveryService() {
  return createScriptDeliveryService(scriptDeliveryRepository(), actorIsStaff);
}

export function getPeopleService() {
  return createPeopleService(peopleRepository(), actorIsStaff);
}

export function getAuditionService() {
  return createAuditionService(auditionRepository(), actorIsStaff);
}

export function getScheduleService() {
  return createScheduleService(scheduleRepository());
}

export function getAnnouncementService() {
  return createAnnouncementService(announcementRepository());
}

export function getChatService() {
  return createChatService(chatRepository());
}

export function getTicketService() {
  return createTicketService(ticketRepository(actorIsStaff));
}

export function getVettingService() {
  const projects = labProjectRepository();
  return createVettingService(
    vettingRepository(),
    scriptGate(),
    (userId) => projects.rolesForUser(userId),
    async (userId) => {
      const membership = await platformRepository().findMembership(PLATFORM_TENANT_ID, userId);
      return membership?.role === "member" || membership?.role === "staff";
    },
    (actor, projectId) => getVersionService().snapshot(actor, projectId, { label: "Vetting round" }),
    createId,
  );
}

export function getVersionService() {
  const projects = labProjectRepository();
  const structure = scriptStructureRepository();
  const songs = songRepository();
  return createVersionService(
    versionRepository(),
    scriptGate(),
    (userId) => projects.rolesForUser(userId),
    async (projectId, sceneId) => {
      const scene = await structure.scene(sceneId);
      return Boolean(scene && scene.projectId === projectId);
    },
    async (projectId, songId) => {
      const song = await songs.song(songId);
      return Boolean(song && song.projectId === projectId);
    },
  );
}

export function getSongService() {
  return createSongService(songRepository(), scriptGate(), getVersionService());
}

export function getNoteService() {
  const projects = labProjectRepository();
  return createNoteService(noteRepository(), scriptGate(), (userId) => projects.rolesForUser(userId));
}

export function getAssetService() {
  const projects = labProjectRepository();
  return createAssetService(assetRepository(), scriptGate(), (userId) => projects.rolesForUser(userId), deleteLabAssetBlob);
}

export function getCompanyService() {
  const structure = scriptStructureRepository();
  const songs = songRepository();
  const notes = noteRepository();
  return createCompanyService(companyRepository(), scriptGate(), {
    characterScenes: async (id) => [...new Set([...(await structure.scenesCitingCharacter(id)), ...(await songs.scenesCitingCharacter(id))])],
    ensembleScenes: async (id) => [...new Set([...(await structure.scenesCitingEnsemble(id)), ...(await songs.scenesCitingEnsemble(id))])],
    clearNotes: (kind, id) => notes.deleteForTarget(kind, id),
  });
}

export function getScriptService() {
  return createScriptService(scriptStructureRepository(), scriptGate(), getVersionService());
}

export function getLabProjectService() {
  return createLabProjectService(labProjectRepository(), {
    requireStaff: (actor) => getPlatformService().requireStaff(actor),
    isEligible: (pitchId) => getStaffDecisionService().isSponsorshipEligible(pitchId),
    send: sendAppEmail,
    appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "",
  });
}

export async function getBrand(tenantId: string) {
  return readBrand(tenantId);
}

export async function saveBrand(tenantId: string, brand: TenantBrand) {
  return writeBrand(tenantId, brand);
}

export async function getPublicBrand(slug: string) {
  if (!hasDatabase()) {
    return null;
  }
  return findPublicBrand(slug);
}
