import type { LabRole } from "@/lib/lab-project";
import type { Actor } from "@/server/auth/actor";
import { assertLabAssetPath } from "@/server/files/lab-asset-path";
import type { ScriptGate } from "@/server/script/access";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export type LabAsset = {
  id: string;
  projectId: string;
  label: string;
  tags: string[];
  pathname: string;
  contentType: string;
  size: number;
  authorship: "human";
  uploadedBy: string;
  uploaderEmail: string;
};

export type AssetRepository = {
  list(projectId: string): Promise<LabAsset[]>;
  find(id: string): Promise<LabAsset | null>;
  create(asset: LabAsset): Promise<void>;
  update(asset: LabAsset): Promise<void>;
  remove(id: string): Promise<void>;
  pathnameCited(pathname: string): Promise<boolean>;
};

export type AssetList = { canWrite: boolean; assets: LabAsset[] };

export type AssetService = {
  listAssets(actor: Actor, projectId: string): Promise<AssetList | null>;
  createAsset(
    actor: Actor,
    projectId: string,
    input: { label?: string; tags?: string[]; pathname?: string; contentType?: string; size?: number; authorship?: string },
  ): Promise<LabAsset | null>;
  updateAsset(actor: Actor, projectId: string, assetId: string, input: { label?: string; tags?: string[] }): Promise<LabAsset | null>;
  deleteAsset(actor: Actor, projectId: string, assetId: string): Promise<LabAsset | null>;
  readAsset(actor: Actor, projectId: string, assetId: string): Promise<LabAsset | null>;
};

const WRITERS = new Set<LabRole>(["owner", "project_manager", "collaborator"]);

function labelOf(value: string | undefined, current?: string) {
  const label = (value ?? current ?? "").trim();
  if (!label) {
    throw new ValidationError("Enter a label");
  }
  if (label.length > 140) {
    throw new ValidationError("Use a label of 140 characters or fewer");
  }
  return label;
}

function tagsOf(value: string[] | undefined, current?: string[]) {
  const source = value ?? current ?? [];
  const tags = [...new Set(source.map((tag) => tag.trim()).filter(Boolean))];
  if (tags.some((tag) => tag.length > 40)) {
    throw new ValidationError("Use tags of 40 characters or fewer");
  }
  return tags;
}

export function createAssetService(
  repository: AssetRepository,
  gate: ScriptGate,
  rolesForUser: (userId: string) => Promise<Array<{ projectId: string; role: LabRole }>>,
  removeBlob: (pathname: string) => Promise<void>,
): AssetService {
  async function writer(actor: Actor, projectId: string) {
    const access = await gate.open(actor, projectId);
    if (!access) return null;
    if (!actor.userId) {
      throw new TenantScopeError("You cannot change this project");
    }
    const roles = (await rolesForUser(actor.userId)).filter((role) => role.projectId === projectId).map((role) => role.role);
    if (!roles.some((role) => WRITERS.has(role))) {
      throw new TenantScopeError("You cannot change this project");
    }
    return actor.userId;
  }

  async function canWrite(actor: Actor, projectId: string) {
    if (!actor.userId) return false;
    const roles = await rolesForUser(actor.userId);
    return roles.some((role) => role.projectId === projectId && WRITERS.has(role.role));
  }

  return {
    async listAssets(actor, projectId) {
      const access = await gate.open(actor, projectId);
      if (!access) return null;
      return { canWrite: await canWrite(actor, projectId), assets: await repository.list(projectId) };
    },
    async createAsset(actor, projectId, input) {
      const userId = await writer(actor, projectId);
      if (!userId) return null;
      if (input.authorship !== "human") {
        throw new ValidationError("Authorship must be human");
      }
      const pathname = input.pathname ?? "";
      const id = assertLabAssetPath(projectId, pathname);
      const asset: LabAsset = {
        id,
        projectId,
        label: labelOf(input.label),
        tags: tagsOf(input.tags),
        pathname,
        contentType: (input.contentType ?? "").trim() || "application/octet-stream",
        size: typeof input.size === "number" && input.size >= 0 ? input.size : 0,
        authorship: "human",
        uploadedBy: userId,
        uploaderEmail: "",
      };
      await repository.create(asset);
      return asset;
    },
    async updateAsset(actor, projectId, assetId, input) {
      if (!(await writer(actor, projectId))) return null;
      const current = await repository.find(assetId);
      if (!current || current.projectId !== projectId) return null;
      const next = {
        ...current,
        label: labelOf(input.label, current.label),
        tags: tagsOf(input.tags, current.tags),
        pathname: current.pathname,
        authorship: current.authorship,
      };
      await repository.update(next);
      return next;
    },
    async deleteAsset(actor, projectId, assetId) {
      if (!(await writer(actor, projectId))) return null;
      const current = await repository.find(assetId);
      if (!current || current.projectId !== projectId) return null;
      if (!(await repository.pathnameCited(current.pathname))) {
        await removeBlob(current.pathname);
      }
      await repository.remove(assetId);
      return current;
    },
    async readAsset(actor, projectId, assetId) {
      const access = await gate.open(actor, projectId);
      if (!access) return null;
      const asset = await repository.find(assetId);
      if (!asset || asset.projectId !== projectId) return null;
      return asset;
    },
  };
}
