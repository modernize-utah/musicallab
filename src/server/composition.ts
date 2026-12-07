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
import { platformRepository } from "@/server/db/platform-repository";
import { createPlatformService } from "@/server/platform/platform-service";
import { createProfileService } from "@/server/profile/profile-service";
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
