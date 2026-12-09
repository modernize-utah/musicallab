import { createId, withScope } from "@/server/db/scoped";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type { PersonRelationship } from "@/lib/minors";
import type { ChatChannel, ChatMessage, ChatRepository } from "@/server/productions/chat-service";

const platform = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

export function chatRepository(): ChatRepository {
  return {
    async license(id) {
      const row = await withScope(platform, async (db) => db.labLicense.findFirst({ where: { id } }));
      if (!row) return null;
      const producerTenantId = text(row.producerTenantId);
      const tenant = await withScope({ type: "tenant", tenantId: producerTenantId }, async (db) => db.tenant.findFirst());
      const status = text(row.status);
      return {
        producerTenantId,
        status: status === "awaiting_payment" || status === "void" ? status : "accepted",
        state: typeof tenant?.state === "string" ? tenant.state : null,
      };
    },
    async role(tenantId, userId) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) => db.membership.findFirst({ where: { userId } }));
      return row ? text(row.role) : null;
    },
    async assignments(tenantId, licenseId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodAssignment.findMany({ where: { licenseId } }));
      return rows.map((row) => ({ userId: text(row.userId), position: text(row.position) }));
    },
    async relationships(tenantId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodRelationship.findMany({}));
      return rows.map((row) => ({
        kind: (text(row.kind) === "parent" || text(row.kind) === "sibling" ? text(row.kind) : "guardian") as PersonRelationship["kind"],
        fromUserId: text(row.fromUserId),
        toUserId: text(row.toUserId),
      }));
    },
    async policies() {
      const rows = await withScope(platform, async (db) => db.minorPolicy.findMany({}));
      return rows.map((row) => ({
        state: text(row.state),
        guardianRequiredUnder: Number(row.guardianRequiredUnder ?? 18),
        chatLimited: row.chatLimited !== false,
      }));
    },
    async person(userId) {
      const row = await withScope({ type: "user", userId }, async (db) => db.userProfile.findFirst());
      if (!row) return { userId, birthDate: null, chatOptIn: false };
      return {
        userId,
        birthDate: row.birthDate instanceof Date ? row.birthDate.toISOString().slice(0, 10) : null,
        chatOptIn: row.chatOptIn === true,
      };
    },
    async setOptIn(userId, enabled) {
      await withScope({ type: "user", userId }, async (db) => {
        await db.userProfile.updateMany({ where: {}, data: { chatOptIn: enabled } });
      });
    },
    async channels(tenantId, licenseId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodChannel.findMany({ where: { licenseId } }));
      const members = await withScope({ type: "tenant", tenantId }, async (db) => db.prodChannelMember.findMany({}));
      return rows.map((row) => ({
        id: text(row.id),
        licenseId: text(row.licenseId),
        kind: text(row.kind) === "group" ? "group" as const : "dm" as const,
        name: text(row.name),
        memberIds: members.filter((member) => text(member.channelId) === text(row.id)).map((member) => text(member.userId)),
      }));
    },
    async channel(tenantId, channelId) {
      const direct = await withScope({ type: "tenant", tenantId }, async (db) => db.prodChannel.findFirst({ where: { id: channelId } }));
      if (!direct) return null;
      const match = (await this.channels(tenantId, text(direct.licenseId))).find((row) => row.id === channelId);
      return match ?? null;
    },
    async insertChannel(tenantId, channel: ChatChannel) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodChannel.create({
          data: { id: channel.id, tenantId, licenseId: channel.licenseId, kind: channel.kind, name: channel.name, createdBy: channel.memberIds[0] ?? "" },
        });
        for (const userId of channel.memberIds) {
          await db.prodChannelMember.create({ data: { id: createId("member"), tenantId, channelId: channel.id, userId } });
        }
      });
    },
    async messages(tenantId, channelId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodChatMessage.findMany({ where: { channelId } }));
      return rows.map((row) => ({
        id: text(row.id),
        channelId: text(row.channelId),
        authorUserId: text(row.authorUserId),
        body: text(row.body),
        createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : text(row.createdAt),
      }));
    },
    async insertMessage(tenantId, message: ChatMessage) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodChatMessage.create({
          data: { id: message.id, tenantId, channelId: message.channelId, authorUserId: message.authorUserId, body: message.body },
        });
      });
    },
  };
}
