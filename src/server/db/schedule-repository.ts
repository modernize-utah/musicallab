import { createId, withScope } from "@/server/db/scoped";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type { ScheduleEvent, ScheduleRepository } from "@/server/productions/schedule-service";

const platform = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function when(value: unknown) {
  return value instanceof Date ? value.toISOString() : text(value);
}

function eventFrom(row: Record<string, unknown>): ScheduleEvent {
  return {
    id: text(row.id),
    licenseId: text(row.licenseId),
    kind: text(row.kind),
    title: text(row.title),
    startsAt: when(row.startsAt),
    endsAt: when(row.endsAt),
    location: text(row.location),
    sceneId: typeof row.sceneId === "string" ? row.sceneId : null,
    songId: typeof row.songId === "string" ? row.songId : null,
  };
}

export function scheduleRepository(): ScheduleRepository {
  return {
    async license(id) {
      const row = await withScope(platform, async (db) => db.labLicense.findFirst({ where: { id } }));
      if (!row) return null;
      const status = text(row.status);
      return { producerTenantId: text(row.producerTenantId), status: status === "awaiting_payment" || status === "void" ? status : "accepted" };
    },
    async role(tenantId, userId) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) => db.membership.findFirst({ where: { userId } }));
      return row ? text(row.role) : null;
    },
    async assignments(tenantId, licenseId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodAssignment.findMany({ where: { licenseId } }));
      return rows.map((row) => ({ userId: text(row.userId), position: text(row.position) }));
    },
    async events(tenantId, licenseId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodEvent.findMany({ where: { licenseId } }));
      return rows.map(eventFrom);
    },
    async sceneLicense(tenantId, sceneId) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) => db.prodScene.findFirst({ where: { id: sceneId } }));
      return row ? text(row.licenseId) : null;
    },
    async songLicense(tenantId, songId) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) => db.prodSong.findFirst({ where: { id: songId } }));
      return row ? text(row.licenseId) : null;
    },
    async insertEvent(tenantId, event) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodEvent.create({
          data: {
            id: event.id,
            tenantId,
            licenseId: event.licenseId,
            kind: event.kind,
            title: event.title,
            startsAt: new Date(event.startsAt),
            endsAt: new Date(event.endsAt),
            location: event.location,
            sceneId: event.sceneId,
            songId: event.songId,
          },
        });
      });
    },
    async updateEvent(tenantId, event) {
      const result = await withScope({ type: "tenant", tenantId }, async (db) =>
        db.prodEvent.updateMany({
          where: { id: event.id, licenseId: event.licenseId },
          data: {
            kind: event.kind,
            title: event.title,
            startsAt: new Date(event.startsAt),
            endsAt: new Date(event.endsAt),
            location: event.location,
            sceneId: event.sceneId,
            songId: event.songId,
          },
        }),
      );
      return Number((result as { count?: number }).count ?? 0) > 0;
    },
    async deleteEvent(tenantId, licenseId, eventId) {
      const result = await withScope({ type: "tenant", tenantId }, async (db) => db.prodEvent.deleteMany({ where: { id: eventId, licenseId } }));
      return Number((result as { count?: number }).count ?? 0) > 0;
    },
    async saveToken(tenantId, licenseId, tokenHash, prefix) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodCalendarToken.deleteMany({ where: { licenseId } });
        await db.prodCalendarToken.create({
          data: { id: createId("cal"), tenantId, licenseId, tokenHash, prefix },
        });
      });
    },
    async findToken(tokenHash) {
      const row = await withScope({ type: "calendar", tokenHash }, async (db) => db.prodCalendarToken.findFirst({ where: { tokenHash } }));
      if (!row) return null;
      return { tenantId: text(row.tenantId), licenseId: text(row.licenseId) };
    },
  };
}
