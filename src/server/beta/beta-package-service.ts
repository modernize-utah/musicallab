import type { Actor } from "@/server/auth/actor";
import {
  assertBetaAuthorship,
  assertBetaFileType,
  isBetaSlot,
  isRequiredBetaSlot,
  missingBetaSlots,
  slotCategories,
  type BetaSlot,
  type MissingBetaSlot,
} from "@/lib/beta";
import type { LabRole } from "@/lib/lab-project";
import { assertBetaAssetPath } from "@/server/files/lab-asset-path";
import type { ScriptGate } from "@/server/script/access";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export type BetaFile = {
  id: string;
  projectId: string;
  songId: string | null;
  slot: BetaSlot;
  label: string;
  tags: string[];
  pathname: string;
  contentType: string;
  size: number;
  authorship: "human";
  uploadedBy: string;
};

export type BetaPackageRecord = {
  id: string;
  projectId: string;
  ownerAccepted: boolean;
  pmAccepted: boolean;
};

export type BetaSnapshot = {
  project: { id: string; workflowPhase: string; catalogStatus: string; publicAvailable: boolean } | null;
  songs: Array<{ id: string; title: string }>;
  needs: Array<{ category: string; providerUserId: string | null }>;
  files: BetaFile[];
  package: BetaPackageRecord | null;
};

export type BetaRepository = {
  read(projectId: string): Promise<BetaSnapshot>;
  authorshipFor(pathname: string): Promise<string | null>;
  saveFile(file: BetaFile, clearAcceptance: boolean): Promise<string | null>;
  writeFlags(
    projectId: string,
    state: { ownerAccepted: boolean; pmAccepted: boolean; workflowPhase: string; catalogStatus: string },
  ): Promise<void>;
};

export type BetaStatus = {
  workflowPhase: string;
  catalogStatus: string;
  publicAvailable: boolean;
  canUpload: boolean;
  acceptAs: "owner" | "project_manager" | null;
  ownerAccepted: boolean;
  pmAccepted: boolean;
  missing: MissingBetaSlot[];
  files: BetaFile[];
  songs: Array<{ id: string; title: string }>;
};

export type BetaService = {
  status(actor: Actor, projectId: string): Promise<BetaStatus | null>;
  putSlot(
    actor: Actor,
    projectId: string,
    input: {
      slot?: string;
      songId?: string | null;
      authorship?: string;
      pathname?: string;
      label?: string;
      tags?: string[];
      contentType?: string;
      size?: number;
    },
  ): Promise<BetaFile | null>;
  accept(actor: Actor, projectId: string): Promise<BetaStatus | null>;
  revoke(actor: Actor, projectId: string): Promise<BetaStatus | null>;
};

function labelOf(value: string | undefined) {
  const label = (value ?? "").trim();
  if (!label || label.length > 140) {
    throw new ValidationError("Enter a label");
  }
  return label;
}

function tagsOf(slot: BetaSlot, tags: string[] | undefined) {
  const cleaned = (tags ?? []).map((tag) => tag.trim()).filter(Boolean);
  if (slot === "protected" && cleaned.length === 0) {
    throw new ValidationError("Add a tag");
  }
  return cleaned;
}

function present(snapshot: BetaSnapshot, canUpload: boolean, acceptAs: BetaStatus["acceptAs"]): BetaStatus {
  return {
    workflowPhase: snapshot.project?.workflowPhase ?? "planning",
    catalogStatus: snapshot.project?.catalogStatus ?? "in_development",
    publicAvailable: snapshot.project?.publicAvailable ?? false,
    canUpload,
    acceptAs,
    ownerAccepted: snapshot.package?.ownerAccepted ?? false,
    pmAccepted: snapshot.package?.pmAccepted ?? false,
    missing: missingBetaSlots(snapshot.songs, snapshot.files),
    files: snapshot.files,
    songs: snapshot.songs,
  };
}

export function createBetaPackageService(
  repository: BetaRepository,
  gate: ScriptGate,
  rolesForUser: (userId: string) => Promise<Array<{ projectId: string; role: LabRole }>>,
  removeBlob: (pathname: string) => Promise<void>,
): BetaService {
  async function roles(actor: Actor, projectId: string) {
    if (!actor.userId) return [];
    return (await rolesForUser(actor.userId)).filter((role) => role.projectId === projectId).map((role) => role.role);
  }

  function acceptAs(roleNames: LabRole[]): BetaStatus["acceptAs"] {
    if (roleNames.includes("owner")) return "owner";
    if (roleNames.includes("project_manager")) return "project_manager";
    return null;
  }

  async function assertUploader(actor: Actor, projectId: string, slot: BetaSlot) {
    const open = await gate.open(actor, projectId);
    if (!open) return null;
    const names = await roles(actor, projectId);
    if (names.some((role) => role === "owner" || role === "project_manager" || role === "collaborator")) {
      return actor.userId;
    }
    const allowed = slotCategories(slot);
    const snapshot = await repository.read(projectId);
    const assigned = snapshot.needs.some(
      (need) => need.providerUserId === actor.userId && allowed.includes(need.category),
    );
    if (names.includes("service_provider") && assigned) {
      return actor.userId;
    }
    throw new TenantScopeError("You cannot change this project");
  }

  return {
    async status(actor, projectId) {
      const open = await gate.open(actor, projectId);
      if (!open) return null;
      const snapshot = await repository.read(projectId);
      const names = await roles(actor, projectId);
      const upload = names.some((role) => role === "owner" || role === "project_manager" || role === "collaborator" || role === "service_provider");
      return present(snapshot, upload, acceptAs(names));
    },
    async putSlot(actor, projectId, input) {
      const slot = input.slot ?? "";
      if (!isBetaSlot(slot)) {
        throw new ValidationError("Choose a slot");
      }
      const userId = await assertUploader(actor, projectId, slot);
      if (!userId) return null;
      const snapshot = await repository.read(projectId);
      if (!snapshot.project || snapshot.project.workflowPhase !== "beta_prep") {
        throw new ValidationError("The project is not in Beta prep");
      }
      const authorship = assertBetaAuthorship(slot, input.authorship ?? "");
      const contentType = (input.contentType ?? "").trim() || "application/octet-stream";
      assertBetaFileType(slot, contentType);
      const songId = input.songId ?? null;
      if (slot === "beta_book" || slot === "protected") {
        if (songId) throw new ValidationError("That file belongs to the project");
      } else if (!snapshot.songs.some((song) => song.id === songId)) {
        throw new ValidationError("That song is not in this project");
      }
      const pathname = input.pathname ?? "";
      const existing = await repository.authorshipFor(pathname);
      if (existing === "ai_demo") {
        throw new ValidationError("An AI demo cannot fill a beta slot");
      }
      const id = assertBetaAssetPath(projectId, pathname);
      const file: BetaFile = {
        id,
        projectId,
        songId: slot === "beta_book" || slot === "protected" ? null : songId,
        slot,
        label: labelOf(input.label),
        tags: tagsOf(slot, input.tags),
        pathname,
        contentType,
        size: typeof input.size === "number" && input.size >= 0 ? input.size : 0,
        authorship,
        uploadedBy: userId,
      };
      const previous = await repository.saveFile(file, isRequiredBetaSlot(slot));
      if (previous) {
        await removeBlob(previous);
      }
      return file;
    },
    async accept(actor, projectId) {
      const open = await gate.open(actor, projectId);
      if (!open) return null;
      const names = await roles(actor, projectId);
      const flag = acceptAs(names);
      if (!flag) {
        throw new TenantScopeError("You cannot change this project");
      }
      await applyFlag(repository, projectId, flag, true);
      return present(await repository.read(projectId), true, flag);
    },
    async revoke(actor, projectId) {
      const open = await gate.open(actor, projectId);
      if (!open) return null;
      const names = await roles(actor, projectId);
      const flag = acceptAs(names);
      if (!flag) {
        throw new TenantScopeError("You cannot change this project");
      }
      await applyFlag(repository, projectId, flag, false);
      return present(await repository.read(projectId), true, flag);
    },
  };
}

export async function applyFlag(
  repository: BetaRepository,
  projectId: string,
  flag: "owner" | "project_manager",
  accepted: boolean,
) {
  const snapshot = await repository.read(projectId);
  if (!snapshot.project || snapshot.project.workflowPhase !== "beta_prep") {
    throw new ValidationError("The project is not in Beta prep");
  }
  const ownerAccepted = flag === "owner" ? accepted : (snapshot.package?.ownerAccepted ?? false);
  const pmAccepted = flag === "project_manager" ? accepted : (snapshot.package?.pmAccepted ?? false);
  const missing = missingBetaSlots(snapshot.songs, snapshot.files);
  if (ownerAccepted && pmAccepted && missing.length > 0) {
    throw new ValidationError("The beta package is still missing files");
  }
  const complete = ownerAccepted && pmAccepted && missing.length === 0;
  await repository.writeFlags(projectId, {
    ownerAccepted,
    pmAccepted,
    workflowPhase: complete ? "beta_production" : snapshot.project.workflowPhase,
    catalogStatus: complete ? "beta" : snapshot.project.catalogStatus,
  });
}
