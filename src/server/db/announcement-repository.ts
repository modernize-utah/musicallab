import { getPrisma } from "@/server/db/client";
import { withScope } from "@/server/db/scoped";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type { PersonRelationship } from "@/lib/minors";
import type { AnnouncementRepository, NoticeRow } from "@/server/productions/announcement-service";
import { createId } from "@/server/ids";
import { text } from "@/server/db/row";

const platform = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };

export function announcementRepository(): AnnouncementRepository {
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
    async placements(tenantId, licenseId) {
      const casts = await withScope({ type: "tenant", tenantId }, async (db) => db.prodCast.findMany({ where: { licenseId } }));
      const castIds = new Set(casts.map((cast) => text(cast.id)));
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodPlacement.findMany({}));
      return rows
        .filter((row) => castIds.has(text(row.castId)))
        .map((row) => ({ userId: text(row.userId), castId: text(row.castId), characterId: text(row.characterId) }));
    },
    async sceneCharacters(tenantId, licenseId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodSceneCharacter.findMany({ where: { licenseId } }));
      const scenes = await withScope({ type: "tenant", tenantId }, async (db) => db.prodScene.findMany({ where: { licenseId } }));
      const characters = await withScope({ type: "tenant", tenantId }, async (db) => db.prodCharacter.findMany({ where: { licenseId } }));
      const sceneBySource = new Map(scenes.map((scene) => [text(scene.sourceId), text(scene.id)]));
      const characterBySource = new Map(characters.map((character) => [text(character.sourceId), text(character.id)]));
      return rows.flatMap((row) => {
        const sceneId = sceneBySource.get(text(row.sceneSourceId));
        const characterId = characterBySource.get(text(row.characterSourceId));
        return sceneId && characterId ? [{ sceneId, characterId }] : [];
      });
    },
    async songCharacters(tenantId, licenseId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodSongCharacter.findMany({ where: { licenseId } }));
      const songs = await withScope({ type: "tenant", tenantId }, async (db) => db.prodSong.findMany({ where: { licenseId } }));
      const characters = await withScope({ type: "tenant", tenantId }, async (db) => db.prodCharacter.findMany({ where: { licenseId } }));
      const songBySource = new Map(songs.map((song) => [text(song.sourceId), text(song.id)]));
      const characterBySource = new Map(characters.map((character) => [text(character.sourceId), text(character.id)]));
      return rows.flatMap((row) => {
        const songId = songBySource.get(text(row.songSourceId));
        const characterId = characterBySource.get(text(row.characterSourceId));
        return songId && characterId ? [{ songId, characterId }] : [];
      });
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
    async profile(userId) {
      const row = await withScope({ type: "user", userId }, async (db) => db.userProfile.findFirst());
      if (!row) return null;
      const user = await getPrisma().user.findFirst({ where: { id: userId } });
      return {
        email: user?.email ?? "",
        phone: text(row.phone),
        emailOptIn: row.emailOptIn === true,
        smsOptIn: row.smsOptIn === true,
        birthDate: row.birthDate instanceof Date ? row.birthDate.toISOString().slice(0, 10) : null,
      };
    },
    async insertAnnouncement(tenantId, row) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodAnnouncement.create({
          data: {
            id: row.id,
            tenantId,
            licenseId: row.licenseId,
            authorUserId: row.authorUserId,
            body: row.body,
            audience: row.audience,
          },
        });
      });
    },
    async insertNotice(tenantId, notice) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodNotice.create({
          data: {
            id: notice.id,
            tenantId,
            announcementId: notice.announcementId,
            userId: notice.userId,
            channel: notice.channel,
            status: notice.status,
            body: notice.body,
          },
        });
      });
    },
    async tenantIds(userId) {
      const rows = await withScope({ type: "user", userId }, async (db) => db.membership.findMany({}));
      return rows.map((row) => text(row.tenantId));
    },
    async noticesForUser(tenantId, userId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodNotice.findMany({ where: { userId, channel: "app" } }));
      const announcements = await withScope({ type: "tenant", tenantId }, async (db) => db.prodAnnouncement.findMany({}));
      const bodies = new Map(announcements.map((row) => [text(row.id), text(row.body)]));
      return rows.map((row) => ({
        id: text(row.id),
        announcementId: text(row.announcementId),
        userId: text(row.userId),
        channel: "app" as const,
        status: text(row.status) === "skipped" ? "skipped" as const : "sent" as const,
        readAt: row.readAt instanceof Date ? row.readAt.toISOString() : null,
        body: text(row.body) || bodies.get(text(row.announcementId)) || "",
        tenantId,
      }));
    },
    async markRead(tenantId, noticeId, userId, readAt) {
      const result = await withScope({ type: "tenant", tenantId }, async (db) =>
        db.prodNotice.updateMany({ where: { id: noticeId, userId }, data: { readAt: new Date(readAt) } }),
      );
      return Number((result as { count?: number }).count ?? 0) > 0;
    },
    async saveReminder(tenantId, licenseId, userId, remindMinutes) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        const existing = await db.prodReminderPref.findFirst({ where: { licenseId, userId } });
        if (existing) {
          await db.prodReminderPref.updateMany({ where: { id: text(existing.id) }, data: { remindMinutes } });
          return;
        }
        await db.prodReminderPref.create({ data: { id: createId("remind"), tenantId, licenseId, userId, remindMinutes } });
      });
    },
    async reminderPrefs() {
      const licenses = await withScope(platform, async (db) => db.labLicense.findMany({}));
      const prefs: Array<{ tenantId: string; licenseId: string; userId: string; remindMinutes: number | null }> = [];
      for (const license of licenses) {
        const tenantId = text(license.producerTenantId);
        const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodReminderPref.findMany({ where: { licenseId: text(license.id) } }));
        for (const row of rows) {
          prefs.push({
            tenantId,
            licenseId: text(row.licenseId),
            userId: text(row.userId),
            remindMinutes: typeof row.remindMinutes === "number" ? row.remindMinutes : null,
          });
        }
      }
      return prefs;
    },
    async eventsInWindow(tenantId, licenseId, from, to) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodEvent.findMany({ where: { licenseId } }));
      return rows
        .map((row) => ({ id: text(row.id), title: text(row.title), startsAt: row.startsAt instanceof Date ? row.startsAt.toISOString() : text(row.startsAt) }))
        .filter((row) => {
          const start = new Date(row.startsAt).getTime();
          return start >= from.getTime() && start <= to.getTime();
        });
    },
    async reminderSent(tenantId, eventId, userId) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) => db.prodReminderSend.findFirst({ where: { eventId, userId } }));
      return Boolean(row);
    },
    async markReminder(tenantId, eventId, userId) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        const existing = await db.prodReminderSend.findFirst({ where: { eventId, userId } });
        if (existing) return;
        await db.prodReminderSend.create({ data: { id: createId("sent"), tenantId, eventId, userId } });
      });
    },
  };
}

export type { NoticeRow };
