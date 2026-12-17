import "server-only";
import type { TenantBrand } from "@/lib/brand";
import { authenticateRequest } from "@/server/auth/authenticate";
import type { Actor } from "@/server/auth/actor";
import { createCommunityService } from "@/server/communities/community-service";
import { hasDatabase } from "@/server/db/client";
import { communityRepository } from "@/server/db/community-repository";
import { pitchRepository } from "@/server/db/pitch-repository";
import { platformRepository } from "@/server/db/platform-repository";
import { profileRepository } from "@/server/db/product-repository";
import { ratingRepository } from "@/server/db/rating-repository";
import { createTenantNote, findActiveApiKey, findPublicBrand, listTenantNotes, readBrand, writeBrand } from "@/server/db/records";
import { staffDecisionRepository } from "@/server/db/staff-decision-repository";
import { createNotesService } from "@/server/notes/notes-service";
import { createPitchService } from "@/server/pitches/pitch-service";
import { createRatingService } from "@/server/pitches/rating-service";
import { createStaffDecisionService } from "@/server/pitches/staff-decision-service";
import { createPlatformService } from "@/server/platform/platform-service";
import { createProfileService } from "@/server/profile/profile-service";

export async function authenticateProduction(request: Request): Promise<Actor | "unavailable" | null> {
  if (!hasDatabase()) {
    return "unavailable";
  }
  return authenticateRequest(request, { findApiKey: findActiveApiKey });
}

export function getPlatformService() {
  return createPlatformService(platformRepository());
}

export const requireStaff = (actor: Actor) => getPlatformService().requireStaff(actor);
export const actorIsStaff = (actor: Actor) => getPlatformService().isStaff(actor);
export const ensureMember = (actor: Actor) => getPlatformService().ensureMember(actor);

export function getNotesService() {
  return createNotesService({ list: listTenantNotes, create: createTenantNote });
}

export function getCommunityService() {
  return createCommunityService(communityRepository());
}

export function getProfileService() {
  return createProfileService(profileRepository());
}

export function getPitchService() {
  return createPitchService(pitchRepository(), { ensureMember });
}

export function getRatingService() {
  return createRatingService(ratingRepository(), { ensureMember });
}

export function getStaffDecisionService() {
  return createStaffDecisionService(staffDecisionRepository(), getPlatformService());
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
