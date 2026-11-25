import type { Actor } from "@/server/auth/actor";
import { requireTenant } from "@/server/auth/actor";
import { canManageProject, type ProjectRoleRecord, type RoleRecord } from "@/server/access";
import { createId } from "@/server/db/scoped";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export type ContactPreference = {
  userId: string;
  email: string;
  emailOptIn: boolean;
  smsOptIn: boolean;
};

export type InboxMessage = {
  id: string;
  messageId: string;
  tenantId: string;
  projectId: string;
  userId: string;
  authorId: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

export type MessageRepository = {
  roles(tenantId: string): Promise<RoleRecord[]>;
  projectRoles(tenantId: string, projectId: string): Promise<ProjectRoleRecord[]>;
  acceptedApplicantIds(tenantId: string, projectId: string): Promise<string[]>;
  preferences(userIds: string[]): Promise<ContactPreference[]>;
  insert(input: { messageId: string; tenantId: string; projectId: string; authorId: string; body: string; recipients: string[] }): Promise<void>;
  inbox(userId: string): Promise<InboxMessage[]>;
  markRead(userId: string, recipientId: string): Promise<void>;
};

export type Delivery = { userId: string; inApp: true; email: boolean; sms: false };

export function createMessageService(
  repository: MessageRepository,
  mail: { send(message: { to: string; subject: string; text: string }): Promise<void> },
) {
  return {
    async send(actor: Actor, projectId: string, body: string) {
      const tenantId = requireTenant(actor);
      const text = body.trim();
      if (!text) {
        throw new ValidationError("Write a message");
      }
      const [roles, memberships, accepted] = await Promise.all([
        repository.roles(tenantId),
        repository.projectRoles(tenantId, projectId),
        repository.acceptedApplicantIds(tenantId, projectId),
      ]);
      if (!canManageProject({ roles, memberships, userId: actor.userId, machine: actor.method === "api-key" })) {
        throw new ValidationError("You cannot message this project");
      }
      const recipientIds = [...new Set([...memberships.map((membership) => membership.userId), ...accepted])];
      if (recipientIds.length === 0) {
        throw new ValidationError("Accept a volunteer or add project staff before sending a message");
      }
      const prefs = await repository.preferences(recipientIds);
      const known = new Map(prefs.map((pref) => [pref.userId, pref]));
      const deliveries: Delivery[] = recipientIds.map((userId) => ({
        userId,
        inApp: true,
        email: known.get(userId)?.emailOptIn === true,
        sms: false,
      }));
      const messageId = createId("msg");
      await repository.insert({
        messageId,
        tenantId,
        projectId,
        authorId: actor.userId ?? "",
        body: text,
        recipients: recipientIds,
      });
      for (const delivery of deliveries) {
        const pref = known.get(delivery.userId);
        if (delivery.email && pref?.email) {
          await mail.send({ to: pref.email, subject: "A project message", text });
        }
      }
      return { messageId, deliveries };
    },
    async inbox(actor: Actor) {
      if (!actor.userId) {
        throw new TenantScopeError("unauthorized");
      }
      const rows = await repository.inbox(actor.userId);
      return rows.filter((row) => row.userId === actor.userId);
    },
    async markRead(actor: Actor, recipientId: string) {
      if (!actor.userId) {
        throw new TenantScopeError("unauthorized");
      }
      await repository.markRead(actor.userId, recipientId);
    },
  };
}

export type MessageService = ReturnType<typeof createMessageService>;
