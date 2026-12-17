import "server-only";
import { createBetaPackageService } from "@/server/beta/beta-package-service";
import { createCatalogService } from "@/server/catalog/catalog-service";
import { getPlatformService, getStaffDecisionService, requireStaff } from "@/server/composition/platform";
import { betaRepository } from "@/server/db/beta-repository";
import { campaignRepository } from "@/server/db/campaign-repository";
import { catalogRepository } from "@/server/db/catalog-repository";
import { demoRepository } from "@/server/db/demo-repository";
import { labProjectRepository } from "@/server/db/lab-project-repository";
import { planRepository } from "@/server/db/plan-repository";
import { assetRepository, noteRepository } from "@/server/db/production-repository";
import { releaseRepository } from "@/server/db/release-repository";
import { companyRepository, creditRepository } from "@/server/db/script-repository";
import { scriptStructureRepository } from "@/server/db/script-structure-repository";
import { songRepository } from "@/server/db/song-repository";
import { versionRepository } from "@/server/db/version-repository";
import { vettingRepository } from "@/server/db/vetting-repository";
import { createDemoPackageService } from "@/server/demo/demo-package-service";
import { deleteLabAssetBlob } from "@/server/files/blob-store";
import { createId } from "@/server/ids";
import { sendAppEmail } from "@/server/mail";
import { createCampaignService } from "@/server/planning/campaign-service";
import { createPlanService } from "@/server/planning/plan-service";
import { createLabProjectService } from "@/server/projects/lab-project-service";
import { createReleaseService } from "@/server/release/release-service";
import { createScriptGate } from "@/server/script/access";
import { createAssetService } from "@/server/script/asset-service";
import { createCompanyService } from "@/server/script/company-service";
import { createCreditService } from "@/server/script/credit-service";
import { createNoteService } from "@/server/script/note-service";
import { createScriptService } from "@/server/script/script-service";
import { createSongService } from "@/server/script/song-service";
import { createVersionService } from "@/server/script/version-service";
import { createVettingService } from "@/server/vetting/vetting-service";

const rolesForUser = (userId: string) => labProjectRepository().rolesForUser(userId);

function scriptGate() {
  return createScriptGate(labProjectRepository(), requireStaff);
}

export function getLabProjectService() {
  return createLabProjectService(labProjectRepository(), {
    requireStaff,
    isEligible: (pitchId) => getStaffDecisionService().isSponsorshipEligible(pitchId),
    send: sendAppEmail,
    appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "",
  });
}

export function getVersionService() {
  const structure = scriptStructureRepository();
  const songs = songRepository();
  return createVersionService(
    versionRepository(),
    scriptGate(),
    rolesForUser,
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

export function getScriptService() {
  return createScriptService(scriptStructureRepository(), scriptGate(), getVersionService());
}

export function getSongService() {
  return createSongService(songRepository(), scriptGate(), getVersionService());
}

export function getCreditService() {
  return createCreditService(creditRepository(), scriptGate());
}

export function getCompanyService() {
  const notes = noteRepository();
  return createCompanyService(companyRepository(), scriptGate(), {
    citations: [scriptStructureRepository(), songRepository()],
    clearNotes: (kind, id) => notes.deleteForTarget(kind, id),
  });
}

export function getNoteService() {
  return createNoteService(noteRepository(), scriptGate(), rolesForUser);
}

export function getAssetService() {
  return createAssetService(assetRepository(), scriptGate(), rolesForUser, deleteLabAssetBlob);
}

export function getPlanService() {
  return createPlanService(planRepository(), scriptGate(), rolesForUser, requireStaff);
}

export function getCampaignService() {
  return createCampaignService(campaignRepository(), scriptGate(), rolesForUser, requireStaff);
}

export function getDemoService() {
  return createDemoPackageService(demoRepository(), scriptGate(), rolesForUser, deleteLabAssetBlob);
}

export function getVettingService() {
  return createVettingService(
    vettingRepository(),
    scriptGate(),
    rolesForUser,
    (userId) => getPlatformService().isMember(userId),
    (actor, projectId) => getVersionService().snapshot(actor, projectId, { label: "Vetting round" }),
    createId,
  );
}

export function getBetaService() {
  return createBetaPackageService(betaRepository(), scriptGate(), rolesForUser, deleteLabAssetBlob);
}

export function getCatalogService() {
  return createCatalogService(catalogRepository(), scriptGate(), rolesForUser);
}

export function getReleaseService() {
  return createReleaseService(releaseRepository(), async (actor, projectId, label) =>
    getVersionService().snapshot(actor, projectId, { label }),
  );
}
