import type { Actor } from "@/server/auth/actor";
import type { LabRole } from "@/lib/lab-project";
import {
  assertDemoAuthorship,
  isDemoSlot,
  missingSlots,
  slotCategory,
  type DemoAuthorship,
  type DemoSlot,
  type MissingSlot,
} from "@/lib/demo";
import { assertDemoAssetPath } from "@/server/files/lab-asset-path";
import type { ScriptGate } from "@/server/script/access";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export type DemoFile = {
  id: string;
  projectId: string;
  songId: string | null;
  slot: DemoSlot;
  label: string;
  pathname: string;
  contentType: string;
  size: number;
  authorship: DemoAuthorship;
  uploadedBy: string;
};

export type DemoPackageRecord = {
  id: string;
  projectId: string;
  ownerAccepted: boolean;
  pmAccepted: boolean;
};

export type DemoSnapshot = {
  project: { id: string; workflowPhase: string; catalogStatus: string } | null;
  songs: Array<{ id: string; title: string }>;
  needs: Array<{ category: string; providerUserId: string | null }>;
  files: DemoFile[];
  package: DemoPackageRecord | null;
};

export type DemoRepository = {
  read(projectId: string): Promise<DemoSnapshot>;
  saveFile(file: DemoFile, clearAcceptance: boolean): Promise<string | null>;
  writeFlags(projectId: string, state: { ownerAccepted: boolean; pmAccepted: boolean; workflowPhase: string; catalogStatus: string }): Promise<void>;
};

export type DemoStatus = {
  workflowPhase: string;
  catalogStatus: string;
  canUpload: boolean;
  acceptAs: "owner" | "project_manager" | null;
  ownerAccepted: boolean;
  pmAccepted: boolean;
  missing: MissingSlot[];
  files: DemoFile[];
  songs: Array<{ id: string; title: string }>;
};

export type DemoService = {
  status(actor: Actor, projectId: string): Promise<DemoStatus | null>;
  putSlot(
    actor: Actor,
    projectId: string,
    input: { slot?: string; songId?: string | null; authorship?: string; pathname?: string; label?: string; contentType?: string; size?: number },
  ): Promise<DemoFile | null>;
  accept(actor: Actor, projectId: string): Promise<DemoStatus | null>;
  revoke(actor: Actor, projectId: string): Promise<DemoStatus | null>;
};

const REQUIRED = new Set<DemoSlot>(["book", "melody_sheet", "demo_audio", "backing_track"]);

function labelOf(value: string | undefined) {
  const label = (value ?? "").trim();
  if (!label || label.length > 140) {
    throw new ValidationError("Enter a label");
  }
  return label;
}

function present(snapshot: DemoSnapshot, canUpload: boolean, acceptAs: DemoStatus["acceptAs"]): DemoStatus {
  return {
    workflowPhase: snapshot.project?.workflowPhase ?? "planning",
    catalogStatus: snapshot.project?.catalogStatus ?? "in_development",
    canUpload,
    acceptAs,
    ownerAccepted: snapshot.package?.ownerAccepted ?? false,
    pmAccepted: snapshot.package?.pmAccepted ?? false,
    missing: missingSlots(snapshot.songs, snapshot.files),
    files: snapshot.files,
    songs: snapshot.songs,
  };
}

export function createDemoPackageService(
  repository: DemoRepository,
  gate: ScriptGate,
  rolesForUser: (userId: string) => Promise<Array<{ projectId: string; role: LabRole }>>,
  removeBlob: (pathname: string) => Promise<void>,
): DemoService {
  async function roles(actor: Actor, projectId: string) {
    if (!actor.userId) return [];
    return (await rolesForUser(actor.userId)).filter((role) => role.projectId === projectId).map((role) => role.role);
  }

  function acceptAs(roleNames: LabRole[]): DemoStatus["acceptAs"] {
    if (roleNames.includes("owner")) return "owner";
    if (roleNames.includes("project_manager")) return "project_manager";
    return null;
  }

  async function assertUploader(actor: Actor, projectId: string, slot: DemoSlot) {
    const open = await gate.open(actor, projectId);
    if (!open) return null;
    const names = await roles(actor, projectId);
    if (names.some((role) => role === "owner" || role === "project_manager" || role === "collaborator")) {
      return actor.userId;
    }
    const category = slotCategory(slot);
    const snapshot = await repository.read(projectId);
    const assigned = snapshot.needs.some((need) => need.providerUserId === actor.userId && need.category === category);
    if (names.includes("service_provider") && assigned) {
      return actor.userId;
    }
    throw new TenantScopeError("You cannot change this project");
  }

  function requirePhase(snapshot: DemoSnapshot) {
    if (!snapshot.project) return null;
    if (snapshot.project.workflowPhase !== "demo_creation") {
      throw new ValidationError("The project is not in Demo creation");
    }
    return snapshot.project;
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
      if (!isDemoSlot(slot)) {
        throw new ValidationError("Choose a slot");
      }
      const userId = await assertUploader(actor, projectId, slot);
      if (!userId) return null;
      const snapshot = await repository.read(projectId);
      if (!requirePhase(snapshot)) return null;
      const authorship = assertDemoAuthorship(slot, input.authorship ?? "");
      const contentType = (input.contentType ?? "").trim() || "application/octet-stream";
      if (slot === "melody_sheet" && contentType !== "application/pdf") {
        throw new ValidationError("A melody sheet must be a PDF");
      }
      const songId = input.songId ?? null;
      if (slot === "book") {
        if (songId) throw new ValidationError("The book belongs to the project");
      } else if (!snapshot.songs.some((song) => song.id === songId)) {
        throw new ValidationError("That song is not in this project");
      }
      const pathname = input.pathname ?? "";
      const id = assertDemoAssetPath(projectId, pathname);
      const file: DemoFile = {
        id,
        projectId,
        songId: slot === "book" ? null : songId,
        slot,
        label: labelOf(input.label),
        pathname,
        contentType,
        size: typeof input.size === "number" && input.size >= 0 ? input.size : 0,
        authorship,
        uploadedBy: userId,
      };
      const previous = await repository.saveFile(file, REQUIRED.has(slot));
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

export function isRequiredSlot(slot: DemoSlot) {
  return REQUIRED.has(slot);
}

export async function applyFlag(
  repository: DemoRepository,
  projectId: string,
  flag: "owner" | "project_manager",
  accepted: boolean,
) {
  const snapshot = await repository.read(projectId);
  if (!snapshot.project || snapshot.project.workflowPhase !== "demo_creation") {
    throw new ValidationError("The project is not in Demo creation");
  }
  const ownerAccepted = flag === "owner" ? accepted : (snapshot.package?.ownerAccepted ?? false);
  const pmAccepted = flag === "project_manager" ? accepted : (snapshot.package?.pmAccepted ?? false);
  const missing = missingSlots(snapshot.songs, snapshot.files);
  if (ownerAccepted && pmAccepted && missing.length > 0) {
    throw new ValidationError("The demo package is still missing files");
  }
  const complete = ownerAccepted && pmAccepted && missing.length === 0;
  await repository.writeFlags(projectId, {
    ownerAccepted,
    pmAccepted,
    workflowPhase: complete ? "demo_vetting" : snapshot.project.workflowPhase,
    catalogStatus: complete ? "being_vetted" : snapshot.project.catalogStatus,
  });
}
