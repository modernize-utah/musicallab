import { randomBytes } from "node:crypto";
import type { Actor } from "@/server/auth/actor";
import { requireTenant } from "@/server/auth/actor";
import { canCreateProject, canManageProject, type ProjectRoleRecord, type RoleRecord } from "@/server/access";
import { createId } from "@/server/db/scoped";
import { requireSlug } from "@/lib/slug";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export type ProjectStatus = "draft" | "published";
export type ProjectVisibility = "listed" | "unlisted";

export type ProjectRecord = {
  id: string;
  tenantId: string;
  organizationId: string | null;
  title: string;
  summary: string;
  slug: string;
  status: ProjectStatus;
  visibility: ProjectVisibility;
  publicToken: string;
  createdBy: string;
};

export type PublicProject = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  tenantId: string;
};

export type ProjectRepository = {
  list(tenantId: string): Promise<ProjectRecord[]>;
  get(tenantId: string, id: string): Promise<ProjectRecord | null>;
  insert(project: ProjectRecord): Promise<void>;
  addManager(input: { id: string; tenantId: string; projectId: string; userId: string }): Promise<void>;
  update(tenantId: string, id: string, patch: Partial<ProjectRecord>): Promise<ProjectRecord>;
  listListed(): Promise<ProjectRecord[]>;
  getListedBySlug(slug: string): Promise<ProjectRecord | null>;
  getByToken(token: string): Promise<ProjectRecord | null>;
  roles(tenantId: string): Promise<RoleRecord[]>;
  projectRoles(tenantId: string, projectId: string): Promise<ProjectRoleRecord[]>;
};

function assertOwned(project: ProjectRecord, tenantId: string) {
  if (project.tenantId !== tenantId) {
    throw new TenantScopeError("Project tenant does not match the active tenant");
  }
  return project;
}

function publicView(project: ProjectRecord): PublicProject {
  return {
    id: project.id,
    slug: project.slug,
    title: project.title,
    summary: project.summary,
    tenantId: project.tenantId,
  };
}

function visiblePublic(project: ProjectRecord | null, visibility: ProjectVisibility) {
  if (!project || project.status !== "published" || project.visibility !== visibility) {
    return null;
  }
  return publicView(project);
}

export function createProjectService(repository: ProjectRepository) {
  return {
    async list(actor: Actor) {
      const tenantId = requireTenant(actor);
      const projects = await repository.list(tenantId);
      return projects.filter((project) => project.tenantId === tenantId);
    },
    async get(actor: Actor, id: string) {
      const tenantId = requireTenant(actor);
      const project = await repository.get(tenantId, id);
      return project ? assertOwned(project, tenantId) : null;
    },
    async create(
      actor: Actor,
      input: { title: string; summary?: string; slug?: string; organizationId?: string | null },
    ) {
      const tenantId = requireTenant(actor);
      const title = input.title.trim();
      if (!title || title.length > 140) {
        throw new ValidationError("Project title is required");
      }
      const organizationId = input.organizationId ?? null;
      const roles = await repository.roles(tenantId);
      if (!canCreateProject(roles, actor.userId, organizationId, actor.method === "api-key")) {
        throw new ValidationError("You cannot create a project here");
      }
      const project: ProjectRecord = {
        id: createId("project"),
        tenantId,
        organizationId,
        title,
        summary: (input.summary ?? "").trim(),
        slug: requireSlug(input.slug?.trim() || title),
        status: "draft",
        visibility: "unlisted",
        publicToken: randomBytes(24).toString("base64url"),
        createdBy: actor.userId ?? "",
      };
      await repository.insert(project);
      if (actor.userId) {
        await repository.addManager({
          id: createId("pmem"),
          tenantId,
          projectId: project.id,
          userId: actor.userId,
        });
      }
      return project;
    },
    async update(
      actor: Actor,
      id: string,
      patch: Partial<Pick<ProjectRecord, "title" | "summary" | "slug" | "status" | "visibility" | "organizationId">>,
    ) {
      const tenantId = requireTenant(actor);
      const current = await repository.get(tenantId, id);
      if (!current) {
        throw new ValidationError("Project not found");
      }
      assertOwned(current, tenantId);
      const [roles, memberships] = await Promise.all([
        repository.roles(tenantId),
        repository.projectRoles(tenantId, id),
      ]);
      if (!canManageProject({ roles, memberships, userId: actor.userId, machine: actor.method === "api-key" })) {
        throw new ValidationError("You cannot manage this project");
      }
      const next: Partial<ProjectRecord> = {};
      if (patch.title !== undefined) {
        const title = patch.title.trim();
        if (!title) {
          throw new ValidationError("Project title is required");
        }
        next.title = title;
      }
      if (patch.summary !== undefined) {
        next.summary = patch.summary.trim();
      }
      if (patch.slug !== undefined) {
        next.slug = requireSlug(patch.slug);
      }
      if (patch.status !== undefined) {
        if (patch.status !== "draft" && patch.status !== "published") {
          throw new ValidationError("Status must be draft or published");
        }
        next.status = patch.status;
      }
      if (patch.visibility !== undefined) {
        if (patch.visibility !== "listed" && patch.visibility !== "unlisted") {
          throw new ValidationError("Visibility must be listed or unlisted");
        }
        next.visibility = patch.visibility;
      }
      if (patch.organizationId !== undefined) {
        next.organizationId = patch.organizationId;
      }
      const updated = await repository.update(tenantId, id, next);
      return assertOwned(updated, tenantId);
    },
    async listPublic() {
      const projects = await repository.listListed();
      return projects.filter((project) => project.status === "published" && project.visibility === "listed").map(publicView);
    },
    async getPublicBySlug(slug: string) {
      return visiblePublic(await repository.getListedBySlug(slug), "listed");
    },
    async getPublicByToken(token: string) {
      return visiblePublic(await repository.getByToken(token), "unlisted");
    },
  };
}

export type ProjectService = ReturnType<typeof createProjectService>;
