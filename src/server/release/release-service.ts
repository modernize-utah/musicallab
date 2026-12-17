import type { LabRole } from "@/lib/lab-project";
import type { Actor } from "@/server/auth/actor";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";
import { createId } from "@/server/ids";

export const CHANGE_MARKS = ["keep", "cut", "rewrite", "replace", "shorten", "lengthen"] as const;
export type ChangeMark = (typeof CHANGE_MARKS)[number];

export type PacketComments = { scenes: Record<string, string>; songs: Record<string, string> };

export type ReleaseProject = {
  id: string;
  tenantId: string;
  workflowPhase: string;
  catalogStatus: string;
  publicAvailable: boolean;
};

export type ReleaseLicense = {
  id: string;
  projectId: string;
  versionId: string;
  producerTenantId: string;
  status: string;
};

export type BetaTerms = { versionId: string; kind: string; minProductions: number | null };

export type FeedbackPacket = {
  id: string;
  projectId: string;
  licenseId: string;
  producerTenantId: string;
  overall: string;
  comments: PacketComments;
  submittedBy: string;
};

export type ScriptTarget = { id: string; title: string };
export type StoredMark = { targetType: "scene" | "song"; targetId: string; mark: ChangeMark; note: string };
export type Confirmations = { ownerConfirmed: boolean; pmConfirmed: boolean };

export type ReleaseRepository = {
  project(projectId: string): Promise<ReleaseProject | null>;
  roles(userId: string, projectId: string): Promise<LabRole[]>;
  companyRole(tenantId: string, userId: string): Promise<string | null>;
  license(licenseId: string): Promise<ReleaseLicense | null>;
  betaTerms(projectId: string, versionId: string): Promise<BetaTerms | null>;
  currentBetaTerms(projectId: string): Promise<BetaTerms | null>;
  copyOutline(producerTenantId: string, licenseId: string): Promise<{ scenes: ScriptTarget[]; songs: ScriptTarget[] }>;
  headOutline(projectId: string): Promise<{ scenes: ScriptTarget[]; songs: ScriptTarget[] }>;
  requirements(projectId: string): Promise<string>;
  saveRequirements(projectId: string, tenantId: string, instructions: string): Promise<void>;
  packets(projectId: string): Promise<FeedbackPacket[]>;
  packetByLicense(licenseId: string): Promise<FeedbackPacket | null>;
  savePacket(packet: FeedbackPacket & { tenantId: string }): Promise<void>;
  packetCount(projectId: string, versionId: string): Promise<number>;
  setPhase(projectId: string, phase: { workflowPhase: string; catalogStatus: string }): Promise<void>;
  marks(projectId: string): Promise<StoredMark[]>;
  saveMark(projectId: string, tenantId: string, mark: StoredMark): Promise<void>;
  confirmations(projectId: string): Promise<Confirmations>;
  saveConfirmations(projectId: string, tenantId: string, flags: Confirmations): Promise<void>;
};

export function countReady(packets: number, minimum: number) {
  return packets >= minimum;
}

function emptyComments(): PacketComments {
  return { scenes: {}, songs: {} };
}

function cleanComments(input: PacketComments | undefined, scenes: ScriptTarget[], songs: ScriptTarget[]): PacketComments {
  const sceneIds = new Set(scenes.map((row) => row.id));
  const songIds = new Set(songs.map((row) => row.id));
  const scenesOut: Record<string, string> = {};
  const songsOut: Record<string, string> = {};
  for (const [id, value] of Object.entries(input?.scenes ?? {})) {
    const text = value.trim();
    if (sceneIds.has(id) && text) scenesOut[id] = text;
  }
  for (const [id, value] of Object.entries(input?.songs ?? {})) {
    const text = value.trim();
    if (songIds.has(id) && text) songsOut[id] = text;
  }
  return { scenes: scenesOut, songs: songsOut };
}

export function createReleaseService(
  repository: ReleaseRepository,
  snapshot: (actor: Actor, projectId: string, label: string) => Promise<{ id: string; number: number } | null>,
  options?: { createId?: (prefix: string) => string },
) {
  const nextId = options?.createId ?? createId;

  async function projectRoles(actor: Actor, projectId: string) {
    const project = await repository.project(projectId);
    if (!project || !actor.userId) return null;
    const roles = await repository.roles(actor.userId, projectId);
    return { project, roles, editor: roles.includes("owner") || roles.includes("project_manager") };
  }

  return {
    countReady,
    async saveRequirements(actor: Actor, projectId: string, instructions: string) {
      const access = await projectRoles(actor, projectId);
      if (!access) return null;
      if (!access.editor) throw new TenantScopeError("Only the owner or project manager can set feedback");
      if (access.project.workflowPhase === "released") throw new ValidationError("This project is already released");
      const text = instructions.trim();
      await repository.saveRequirements(projectId, access.project.tenantId, text);
      return { instructions: text };
    },
    async packetForm(actor: Actor, licenseId: string) {
      const license = await repository.license(licenseId);
      if (!license || license.status !== "accepted" || !actor.userId || actor.tenantId !== license.producerTenantId) return null;
      const role = await repository.companyRole(license.producerTenantId, actor.userId);
      if (role !== "owner" && role !== "producer_admin") return null;
      const project = await repository.project(license.projectId);
      if (!project) return null;
      const outline = await repository.copyOutline(license.producerTenantId, licenseId);
      const packet = await repository.packetByLicense(licenseId);
      return {
        instructions: await repository.requirements(license.projectId),
        overall: packet?.overall ?? "",
        comments: packet?.comments ?? emptyComments(),
        scenes: outline.scenes,
        songs: outline.songs,
        locked: project.workflowPhase !== "beta_production",
      };
    },
    async submitPacket(actor: Actor, licenseId: string, input: { overall?: string; comments?: PacketComments }) {
      const license = await repository.license(licenseId);
      if (!license || license.status !== "accepted" || !actor.userId) return null;
      if (actor.tenantId !== license.producerTenantId) return null;
      const role = await repository.companyRole(license.producerTenantId, actor.userId);
      if (role !== "owner" && role !== "producer_admin") {
        throw new TenantScopeError("Only the company owner or a producer admin can send feedback");
      }
      const project = await repository.project(license.projectId);
      if (!project) return null;
      if (project.workflowPhase !== "beta_production") throw new ValidationError("Feedback is closed");
      const terms = await repository.betaTerms(license.projectId, license.versionId);
      if (!terms || terms.kind !== "beta") throw new ValidationError("That license is not a beta production of this project");
      const overall = (input.overall ?? "").trim();
      if (!overall) throw new ValidationError("Write an overall comment");
      const outline = await repository.copyOutline(license.producerTenantId, licenseId);
      const existing = await repository.packetByLicense(licenseId);
      const packet: FeedbackPacket & { tenantId: string } = {
        id: existing?.id ?? nextId("packet"),
        tenantId: PLATFORM_TENANT_ID,
        projectId: license.projectId,
        licenseId,
        producerTenantId: license.producerTenantId,
        overall,
        comments: cleanComments(input.comments, outline.scenes, outline.songs),
        submittedBy: actor.userId,
      };
      await repository.savePacket(packet);
      return packet;
    },
    async listPackets(actor: Actor, projectId: string) {
      const access = await projectRoles(actor, projectId);
      if (!access?.editor) return null;
      const packets = await repository.packets(projectId);
      return packets.map((packet) => ({
        licenseId: packet.licenseId,
        producerTenantId: packet.producerTenantId,
        overall: packet.overall,
        comments: packet.comments,
      }));
    },
    async enterPolish(actor: Actor, projectId: string) {
      const access = await projectRoles(actor, projectId);
      if (!access) return null;
      if (!access.editor) throw new TenantScopeError("Only the owner or project manager can enter polish");
      if (access.project.workflowPhase !== "beta_production") throw new ValidationError("This project is not in beta production");
      const terms = await repository.currentBetaTerms(projectId);
      if (!terms || terms.minProductions === null) throw new ValidationError("Set the minimum number of beta productions");
      const count = await repository.packetCount(projectId, terms.versionId);
      if (!countReady(count, terms.minProductions)) throw new ValidationError("More beta productions need to send feedback");
      await repository.setPhase(projectId, { workflowPhase: "polish", catalogStatus: "in_development" });
      return { workflowPhase: "polish", catalogStatus: "in_development", publicAvailable: access.project.publicAvailable };
    },
    async polishBoard(actor: Actor, projectId: string) {
      const access = await projectRoles(actor, projectId);
      if (!access?.editor) return null;
      const [outline, marks, flags, instructions] = await Promise.all([
        repository.headOutline(projectId),
        repository.marks(projectId),
        repository.confirmations(projectId),
        repository.requirements(projectId),
      ]);
      const markFor = (targetType: "scene" | "song", targetId: string) =>
        marks.find((row) => row.targetType === targetType && row.targetId === targetId) ?? { targetType, targetId, mark: "keep" as const, note: "" };
      return {
        workflowPhase: access.project.workflowPhase,
        catalogStatus: access.project.catalogStatus,
        publicAvailable: access.project.publicAvailable,
        instructions,
        ownerConfirmed: flags.ownerConfirmed,
        pmConfirmed: flags.pmConfirmed,
        scenes: outline.scenes.map((scene) => ({ ...scene, ...markFor("scene", scene.id) })),
        songs: outline.songs.map((song) => ({ ...song, ...markFor("song", song.id) })),
      };
    },
    async setMark(actor: Actor, projectId: string, input: { targetType?: string; targetId?: string; mark?: string; note?: string }) {
      const access = await projectRoles(actor, projectId);
      if (!access) return null;
      if (!access.editor) throw new TenantScopeError("Only the owner or project manager can mark the script");
      if (access.project.workflowPhase !== "polish") throw new ValidationError("Marks start when the project is in polish");
      if (input.targetType !== "scene" && input.targetType !== "song") throw new ValidationError("Mark a scene or a song");
      if (!CHANGE_MARKS.includes(input.mark as ChangeMark)) throw new ValidationError("Choose keep, cut, rewrite, replace, shorten, or lengthen");
      const outline = await repository.headOutline(projectId);
      const rows = input.targetType === "scene" ? outline.scenes : outline.songs;
      if (!input.targetId || !rows.some((row) => row.id === input.targetId)) {
        throw new ValidationError(input.targetType === "scene" ? "That scene is not in this project" : "That song is not in this project");
      }
      const mark: StoredMark = { targetType: input.targetType, targetId: input.targetId, mark: input.mark as ChangeMark, note: (input.note ?? "").trim() };
      await repository.saveMark(projectId, access.project.tenantId, mark);
      await repository.saveConfirmations(projectId, access.project.tenantId, { ownerConfirmed: false, pmConfirmed: false });
      return mark;
    },
    async confirmMarks(actor: Actor, projectId: string) {
      const access = await projectRoles(actor, projectId);
      if (!access) return null;
      if (!access.editor) throw new TenantScopeError("Only the owner or project manager can confirm the marks");
      if (access.project.workflowPhase !== "polish") throw new ValidationError("Marks start when the project is in polish");
      const flags = await repository.confirmations(projectId);
      const next = {
        ownerConfirmed: flags.ownerConfirmed || access.roles.includes("owner"),
        pmConfirmed: flags.pmConfirmed || access.roles.includes("project_manager"),
      };
      await repository.saveConfirmations(projectId, access.project.tenantId, next);
      return next;
    },
    async release(actor: Actor, projectId: string) {
      const access = await projectRoles(actor, projectId);
      if (!access) return null;
      if (!access.editor) throw new TenantScopeError("Only the owner or project manager can release");
      if (access.project.workflowPhase !== "polish") throw new ValidationError("Release waits until the project is in polish");
      const flags = await repository.confirmations(projectId);
      if (!flags.ownerConfirmed || !flags.pmConfirmed) {
        throw new ValidationError("Both the owner and the project manager confirm the marks before release");
      }
      const version = await snapshot(actor, projectId, "final");
      if (!version) throw new TenantScopeError("You cannot change this project");
      await repository.setPhase(projectId, { workflowPhase: "released", catalogStatus: "final" });
      return {
        version: { id: version.id, number: version.number, label: "final" },
        workflowPhase: "released",
        catalogStatus: "final",
        publicAvailable: access.project.publicAvailable,
      };
    },
  };
}

export type ReleaseService = ReturnType<typeof createReleaseService>;
