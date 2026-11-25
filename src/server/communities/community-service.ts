import { createHash, randomBytes } from "node:crypto";
import type { Actor } from "@/server/auth/actor";
import { requireTenant } from "@/server/auth/actor";
import { canManageCommunity, type RoleRecord } from "@/server/access";
import { createId } from "@/server/db/scoped";
import { requireSlug } from "@/lib/slug";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export type CommunitySummary = {
  id: string;
  slug: string;
  name: string;
  description: string;
  roles: string[];
};

export type OrganizationRecord = { id: string; tenantId: string; name: string; slug: string };

export type InviteRecord = {
  id: string;
  tenantId: string;
  email: string;
  role: string;
  expiresAt: string;
  acceptedAt: string | null;
};

export type MailMessage = { to: string; subject: string; text: string };

export type CommunityRepository = {
  insertCommunity(input: { id: string; slug: string; name: string; description: string; ownerId: string }): Promise<void>;
  listForUser(userId: string): Promise<CommunitySummary[]>;
  setActiveTenant(userId: string, tenantId: string | null): Promise<void>;
  createOrganization(input: OrganizationRecord): Promise<OrganizationRecord>;
  listOrganizations(tenantId: string): Promise<OrganizationRecord[]>;
  listRoles(tenantId: string): Promise<RoleRecord[]>;
  assignRole(input: { id: string; tenantId: string; userId: string; role: string; organizationId: string | null }): Promise<void>;
  createInvite(input: { id: string; tenantId: string; email: string; role: string; tokenHash: string; expiresAt: string }): Promise<void>;
  findInvite(tokenHash: string): Promise<InviteRecord | null>;
  acceptInvite(input: { inviteId: string; tenantId: string; userId: string; role: string }): Promise<void>;
};

function requireUser(actor: Actor): string {
  if (!actor.userId) {
    throw new TenantScopeError("unauthorized");
  }
  return actor.userId;
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function createCommunityService(
  repository: CommunityRepository,
  mail: { send(message: MailMessage): Promise<void> },
  appUrl = "http://localhost:3000",
) {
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
    async invite(actor: Actor, input: { email: string; role: string }) {
      const tenantId = requireTenant(actor);
      const roles = await repository.listRoles(tenantId);
      if (!canManageCommunity(roles, actor.userId, actor.method === "api-key")) {
        throw new ValidationError("You cannot manage this community");
      }
      if (input.role !== "admin" && input.role !== "member") {
        throw new ValidationError("Invite someone as an admin or a member");
      }
      const email = input.email.trim().toLowerCase();
      if (!email.includes("@")) {
        throw new ValidationError("Enter an email address");
      }
      const token = randomBytes(24).toString("base64url");
      const expires = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
      await repository.createInvite({
        id: createId("invite"),
        tenantId,
        email,
        role: input.role,
        tokenHash: hashToken(token),
        expiresAt: expires,
      });
      await mail.send({
        to: email,
        subject: "Join a community on Musical beta",
        text: `Open this link to join: ${appUrl}/app/invites/${token}`,
      });
      return { email };
    },
    async acceptInvite(actor: Actor, token: string) {
      const userId = requireUser(actor);
      const email = actor.email?.trim().toLowerCase() ?? "";
      const invite = await repository.findInvite(hashToken(token));
      if (!invite || invite.acceptedAt || Date.parse(invite.expiresAt) < Date.now()) {
        throw new ValidationError("This invite is no longer valid");
      }
      if (!email || invite.email !== email) {
        throw new ValidationError("Sign in with the invited email address");
      }
      await repository.acceptInvite({
        inviteId: invite.id,
        tenantId: invite.tenantId,
        userId,
        role: invite.role,
      });
      await repository.setActiveTenant(userId, invite.tenantId);
      return { tenantId: invite.tenantId };
    },
  };
}

export type CommunityService = ReturnType<typeof createCommunityService>;
