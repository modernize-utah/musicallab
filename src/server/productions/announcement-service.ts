import { assertMayMessage, type MinorPolicy, type PersonRelationship } from "@/lib/minors";
import type { Actor } from "@/server/auth/actor";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";
import { createId as newId } from "@/server/ids";

const AUDIENCE_KEYS = ["positions", "castId", "characterId", "sceneId", "songId", "relationship"] as const;
const POSITIONS = ["staff", "cast", "volunteer", "parent", "crew"] as const;
const ADMIN = new Set(["owner", "producer_admin"]);

export type Audience = {
  positions?: string[];
  castId?: string;
  characterId?: string;
  sceneId?: string;
  songId?: string;
  relationship?: { kind: "guardians_of" | "siblings_of"; userId: string };
};

export type AudienceTables = {
  assignments: Array<{ userId: string; position: string }>;
  placements: Array<{ userId: string; castId: string; characterId: string }>;
  sceneCharacters: Array<{ sceneId: string; characterId: string }>;
  songCharacters: Array<{ songId: string; characterId: string }>;
  relationships: PersonRelationship[];
};

export type NoticeRow = {
  id: string;
  announcementId: string;
  userId: string;
  channel: "app" | "email" | "sms";
  status: "sent" | "skipped";
  readAt: string | null;
  body: string;
};

type Profile = { email: string; phone: string; emailOptIn: boolean; smsOptIn: boolean; app?: boolean; birthDate: string | null };

export type AnnouncementRepository = {
  license(licenseId: string): Promise<{ producerTenantId: string; status: string; state: string | null } | null>;
  role(tenantId: string, userId: string): Promise<string | null>;
  assignments(tenantId: string, licenseId: string): Promise<Array<{ userId: string; position: string }>>;
  placements(tenantId: string, licenseId: string): Promise<Array<{ userId: string; castId: string; characterId: string }>>;
  sceneCharacters(tenantId: string, licenseId: string): Promise<Array<{ sceneId: string; characterId: string }>>;
  songCharacters(tenantId: string, licenseId: string): Promise<Array<{ songId: string; characterId: string }>>;
  relationships(tenantId: string): Promise<PersonRelationship[]>;
  policies(): Promise<MinorPolicy[]>;
  profile(userId: string): Promise<Profile | null>;
  insertAnnouncement(tenantId: string, row: { id: string; licenseId: string; authorUserId: string; body: string; audience: Audience }): Promise<void>;
  insertNotice(tenantId: string, notice: NoticeRow): Promise<void>;
  noticesForUser(tenantId: string, userId: string): Promise<Array<NoticeRow & { tenantId: string }>>;
  tenantIds(userId: string): Promise<string[]>;
  markRead(tenantId: string, noticeId: string, userId: string, readAt: string): Promise<boolean>;
  saveReminder(tenantId: string, licenseId: string, userId: string, remindMinutes: number | null): Promise<void>;
  reminderPrefs(): Promise<Array<{ tenantId: string; licenseId: string; userId: string; remindMinutes: number | null }>>;
  eventsInWindow(tenantId: string, licenseId: string, from: Date, to: Date): Promise<Array<{ id: string; title: string; startsAt: string }>>;
  reminderSent(tenantId: string, eventId: string, userId: string): Promise<boolean>;
  markReminder(tenantId: string, eventId: string, userId: string): Promise<void>;
};

function intersect(current: Set<string> | null, next: Set<string>) {
  if (!current) return next;
  return new Set([...current].filter((id) => next.has(id)));
}

export function resolveAudienceFrom(audience: Audience, tables: AudienceTables) {
  const unknown = Object.keys(audience).filter((key) => !AUDIENCE_KEYS.includes(key as (typeof AUDIENCE_KEYS)[number]));
  if (unknown.length) throw new ValidationError("That audience field is not supported");
  const present = AUDIENCE_KEYS.some((key) => {
    const value = audience[key];
    return Array.isArray(value) ? value.length > 0 : Boolean(value);
  });
  if (!present) throw new ValidationError("Choose who should receive this announcement");
  let ids: Set<string> | null = null;
  if (audience.positions?.length) {
    if (audience.positions.some((position) => !POSITIONS.includes(position as (typeof POSITIONS)[number]))) {
      throw new ValidationError("Choose a production position");
    }
    ids = intersect(ids, new Set(tables.assignments.filter((row) => audience.positions?.includes(row.position)).map((row) => row.userId)));
  }
  if (audience.castId) {
    ids = intersect(ids, new Set(tables.placements.filter((row) => row.castId === audience.castId).map((row) => row.userId)));
  }
  if (audience.characterId) {
    ids = intersect(ids, new Set(tables.placements.filter((row) => row.characterId === audience.characterId).map((row) => row.userId)));
  }
  if (audience.sceneId) {
    const characters = new Set(tables.sceneCharacters.filter((row) => row.sceneId === audience.sceneId).map((row) => row.characterId));
    ids = intersect(ids, new Set(tables.placements.filter((row) => characters.has(row.characterId)).map((row) => row.userId)));
  }
  if (audience.songId) {
    const characters = new Set(tables.songCharacters.filter((row) => row.songId === audience.songId).map((row) => row.characterId));
    ids = intersect(ids, new Set(tables.placements.filter((row) => characters.has(row.characterId)).map((row) => row.userId)));
  }
  if (audience.relationship) {
    const { kind, userId } = audience.relationship;
    const matches = tables.relationships.flatMap((link) => {
      if (kind === "guardians_of" && (link.kind === "parent" || link.kind === "guardian") && link.toUserId === userId) return [link.fromUserId];
      if (kind === "siblings_of" && link.kind === "sibling" && (link.fromUserId === userId || link.toUserId === userId)) {
        return [link.fromUserId === userId ? link.toUserId : link.fromUserId];
      }
      return [];
    });
    ids = intersect(ids, new Set(matches));
  }
  return [...(ids ?? [])];
}

export function createAnnouncementService(
  repository: AnnouncementRepository,
  options?: {
    now?: () => Date;
    createId?: (prefix: string) => string;
    sendEmail?: (message: { to: string; subject: string; text: string }) => Promise<unknown>;
    sendSms?: (to: string, body: string) => Promise<"sent" | "skipped">;
  },
) {
  const now = options?.now ?? (() => new Date());
  const createId = options?.createId ?? newId;
  const sendEmail = options?.sendEmail ?? (async () => undefined);
  const sendSms = options?.sendSms ?? (async () => "skipped" as const);

  async function access(actor: Actor, licenseId: string, edit: boolean) {
    const license = await repository.license(licenseId);
    if (!license || license.status !== "accepted") return null;
    if (!actor.tenantId || actor.tenantId !== license.producerTenantId || !actor.userId) return null;
    const role = await repository.role(license.producerTenantId, actor.userId);
    if (!role) return null;
    const assignments = await repository.assignments(license.producerTenantId, licenseId);
    const productionStaff = assignments.some((row) => row.userId === actor.userId && row.position === "staff");
    const canEdit = ADMIN.has(role) || productionStaff;
    if (edit && !canEdit) throw new TenantScopeError("Only production staff can send an announcement");
    return { license, assignments, canEdit };
  }

  async function tables(tenantId: string, licenseId: string): Promise<AudienceTables> {
    const [assignments, placements, sceneCharacters, songCharacters, relationships] = await Promise.all([
      repository.assignments(tenantId, licenseId),
      repository.placements(tenantId, licenseId),
      repository.sceneCharacters(tenantId, licenseId),
      repository.songCharacters(tenantId, licenseId),
      repository.relationships(tenantId),
    ]);
    return { assignments, placements, sceneCharacters, songCharacters, relationships };
  }

  return {
    resolveAudienceFrom,
    async preview(actor: Actor, licenseId: string, audience: Audience) {
      const gate = await access(actor, licenseId, false);
      if (!gate?.canEdit) return null;
      return { count: resolveAudienceFrom(audience, await tables(gate.license.producerTenantId, licenseId)).length };
    },
    async send(actor: Actor, licenseId: string, input: { body: string; audience: Audience }) {
      const gate = await access(actor, licenseId, true);
      if (!gate) return null;
      const body = input.body.trim();
      if (!body) throw new ValidationError("An announcement needs a message");
      const roster = await tables(gate.license.producerTenantId, licenseId);
      const recipients = resolveAudienceFrom(input.audience, roster);
      const policies = await repository.policies();
      const policy = policies.find((row) => row.state === gate.license.state) ?? policies.find((row) => row.state === "default") ?? {
        state: "default",
        guardianRequiredUnder: 18,
        chatLimited: true,
      };
      const today = now().toISOString().slice(0, 10);
      const announcementId = createId("announce");
      await repository.insertAnnouncement(gate.license.producerTenantId, {
        id: announcementId,
        licenseId,
        authorUserId: actor.userId ?? "",
        body,
        audience: input.audience,
      });
      const skipped: string[] = [];
      for (const userId of recipients) {
        const profile = await repository.profile(userId);
        try {
          assertMayMessage({ userId, birthDate: profile?.birthDate ?? null, relationships: roster.relationships, policy, today });
        } catch {
          skipped.push(userId);
          continue;
        }
        const notice = async (channel: NoticeRow["channel"], status: NoticeRow["status"]) => {
          await repository.insertNotice(gate.license.producerTenantId, {
            id: createId("notice"),
            announcementId,
            userId,
            channel,
            status,
            readAt: null,
            body,
          });
        };
        await notice("app", "sent");
        if (profile?.emailOptIn) {
          await sendEmail({ to: profile.email, subject: "Production announcement", text: body });
          await notice("email", "sent");
        } else {
          await notice("email", "skipped");
        }
        const sms = profile?.smsOptIn ? await sendSms(profile.phone, body) : "skipped";
        await notice("sms", sms);
      }
      return { announcementId, skipped };
    },
    async listMine(actor: Actor) {
      if (!actor.userId) return [];
      const tenants = await repository.tenantIds(actor.userId);
      const rows = [];
      for (const tenantId of tenants) rows.push(...(await repository.noticesForUser(tenantId, actor.userId)));
      return rows.filter((row) => row.channel === "app").map((row) => ({ ...row, source: "Production announcement" }));
    },
    async markRead(actor: Actor, noticeId: string) {
      if (!actor.userId) return false;
      const tenants = await repository.tenantIds(actor.userId);
      for (const tenantId of tenants) {
        if (await repository.markRead(tenantId, noticeId, actor.userId, now().toISOString())) return true;
      }
      return false;
    },
    async setReminder(actor: Actor, licenseId: string, remindMinutes: number | null) {
      const gate = await access(actor, licenseId, false);
      if (!gate) return null;
      if (remindMinutes !== null && (!Number.isInteger(remindMinutes) || remindMinutes < 0)) {
        throw new ValidationError("Reminder minutes must be a whole number");
      }
      await repository.saveReminder(gate.license.producerTenantId, licenseId, actor.userId ?? "", remindMinutes);
      return { remindMinutes };
    },
    async runReminders(actor: Actor) {
      if (actor.tenantId !== PLATFORM_TENANT_ID) throw new TenantScopeError("Only the platform can send reminders");
      const prefs = await repository.reminderPrefs();
      let created = 0;
      for (const pref of prefs) {
        if (pref.remindMinutes === null) continue;
        const start = now();
        const end = new Date(start.getTime() + pref.remindMinutes * 60_000);
        const events = await repository.eventsInWindow(pref.tenantId, pref.licenseId, start, end);
        for (const event of events) {
          if (await repository.reminderSent(pref.tenantId, event.id, pref.userId)) continue;
          const announcementId = createId("announce");
          const body = `Reminder: ${event.title}`;
          await repository.insertAnnouncement(pref.tenantId, {
            id: announcementId,
            licenseId: pref.licenseId,
            authorUserId: actor.userId ?? "",
            body,
            audience: { positions: ["cast"] },
          });
          await repository.insertNotice(pref.tenantId, {
            id: createId("notice"),
            announcementId,
            userId: pref.userId,
            channel: "app",
            status: "sent",
            readAt: null,
            body,
          });
          await repository.markReminder(pref.tenantId, event.id, pref.userId);
          created += 1;
        }
      }
      return { created };
    },
  };
}

export type AnnouncementService = ReturnType<typeof createAnnouncementService>;
