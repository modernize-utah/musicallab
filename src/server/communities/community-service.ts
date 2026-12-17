import type { Actor } from "@/server/auth/actor";
import { requireTenant } from "@/server/auth/actor";
import { canManageCommunity, type RoleRecord } from "@/server/access";
import { requireSlug } from "@/lib/slug";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";
import { createId } from "@/server/ids";

export type CommunitySummary = {
  id: string;
  slug: string;
  name: string;
  description: string;
  roles: string[];
};

export type OrganizationRecord = { id: string; tenantId: string; name: string; slug: string };

export type CommunityRepository = {
  insertCommunity(input: { id: string; slug: string; name: string; description: string; ownerId: string }): Promise<void>;
  listForUser(userId: string): Promise<CommunitySummary[]>;
  setActiveTenant(userId: string, tenantId: string | null): Promise<void>;
  createOrganization(input: OrganizationRecord): Promise<OrganizationRecord>;
  listOrganizations(tenantId: string): Promise<OrganizationRecord[]>;
  listRoles(tenantId: string): Promise<RoleRecord[]>;
  assignRole(input: { id: string; tenantId: string; userId: string; role: string; organizationId: string | null }): Promise<void>;
};

function requireUser(actor: Actor): string {
  if (!actor.userId) {
    throw new TenantScopeError("unauthorized");
  }
  return actor.userId;
}

export function createCommunityService(repository: CommunityRepository) {
  return {
    async list(actor: Actor) {
      return repository.listForUser(requireUser(actor));
    },
    async create(actor: Actor, input: { name: string; slug?: string; description?: string }) {
      const userId = requireUser(actor);
      const name = input.name.trim();
      if (!name || name.length > 80) {
        throw new ValidationError("Community name is required");
      }
      const slug = requireSlug(input.slug?.trim() || name);
      const description = (input.description ?? "").trim();
      const id = createId("tenant");
      await repository.insertCommunity({ id, slug, name, description, ownerId: userId });
      await repository.setActiveTenant(userId, id);
      return { id, slug, name, description };
    },
    async switchTo(actor: Actor, tenantId: string) {
      const userId = requireUser(actor);
      const communities = await repository.listForUser(userId);
      if (!communities.some((community) => community.id === tenantId)) {
        throw new ValidationError("You are not a member of that community");
      }
      await repository.setActiveTenant(userId, tenantId);
    },
    async listOrganizations(actor: Actor) {
      const tenantId = requireTenant(actor);
      const rows = await repository.listOrganizations(tenantId);
      return rows.filter((row) => row.tenantId === tenantId);
    },
    async createOrganization(actor: Actor, input: { name: string; slug?: string }) {
      const tenantId = requireTenant(actor);
      const roles = await repository.listRoles(tenantId);
      if (!canManageCommunity(roles, actor.userId, actor.method === "api-key")) {
        throw new ValidationError("You cannot manage this community");
      }
      const name = input.name.trim();
      if (!name) {
        throw new ValidationError("Organization name is required");
      }
      const record = {
        id: createId("org"),
        tenantId,
        name,
        slug: requireSlug(input.slug?.trim() || name),
      };
      const created = await repository.createOrganization(record);
      if (created.tenantId !== tenantId) {
        throw new TenantScopeError("Organization tenant does not match the active tenant");
      }
      return created;
    },
    async assignRole(
      actor: Actor,
      input: { userId: string; role: string; organizationId?: string | null },
    ) {
      const tenantId = requireTenant(actor);
      const roles = await repository.listRoles(tenantId);
      if (!canManageCommunity(roles, actor.userId, actor.method === "api-key")) {
        throw new ValidationError("You cannot manage this community");
      }
      const allowed = input.organizationId ? ["admin", "member"] : ["admin", "member", "owner"];
      if (!allowed.includes(input.role)) {
        throw new ValidationError("Unknown role");
      }
      await repository.assignRole({
        id: createId("role"),
        tenantId,
        userId: input.userId,
        role: input.role,
        organizationId: input.organizationId ?? null,
      });
    },
  };
}

export type CommunityService = ReturnType<typeof createCommunityService>;
