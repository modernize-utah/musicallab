import { createHash, randomBytes } from "node:crypto";
import type { Actor } from "@/server/auth/actor";
import { createId as newId } from "@/server/db/scoped";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";
import { renderSchedulePdf } from "@/server/productions/schedule-pdf";

export const EVENT_KINDS = [
  "audition",
  "parent_meeting",
  "rehearsal",
  "technical_rehearsal",
  "set_building",
  "costume_fitting",
  "opening",
  "performance",
  "closing",
  "strike",
  "cast_party",
  "other",
] as const;

export type EventKind = (typeof EVENT_KINDS)[number];

export type ScheduleEvent = {
  id: string;
  licenseId: string;
  kind: string;
  title: string;
  startsAt: string;
  endsAt: string;
  location: string;
  sceneId: string | null;
  songId: string | null;
};

export type ScheduleRepository = {
  license(licenseId: string): Promise<{ producerTenantId: string; status: string } | null>;
  role(tenantId: string, userId: string): Promise<string | null>;
  assignments(tenantId: string, licenseId: string): Promise<Array<{ userId: string; position: string }>>;
  events(tenantId: string, licenseId: string): Promise<ScheduleEvent[]>;
  sceneLicense(tenantId: string, sceneId: string): Promise<string | null>;
  songLicense(tenantId: string, songId: string): Promise<string | null>;
  insertEvent(tenantId: string, event: ScheduleEvent): Promise<void>;
  updateEvent(tenantId: string, event: ScheduleEvent): Promise<boolean>;
  deleteEvent(tenantId: string, licenseId: string, eventId: string): Promise<boolean>;
  saveToken(tenantId: string, licenseId: string, tokenHash: string, prefix: string): Promise<void>;
  findToken(tokenHash: string): Promise<{ tenantId: string; licenseId: string } | null>;
};

const ADMIN = new Set(["owner", "producer_admin"]);

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function stamp(value: string) {
  const date = new Date(value);
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

function escapeText(value: string) {
  return value.replaceAll("\\", "\\\\").replaceAll("\n", "\\n").replaceAll(",", "\\,").replaceAll(";", "\\;");
}

export function googleCalendarUrl(event: Pick<ScheduleEvent, "title" | "startsAt" | "endsAt" | "location">) {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${stamp(event.startsAt)}/${stamp(event.endsAt)}`,
    location: event.location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function toIcal(events: ScheduleEvent[]) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Musical Lab//EN"];
  for (const event of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.id}@musicallab.org`,
      `DTSTART:${stamp(event.startsAt)}`,
      `DTEND:${stamp(event.endsAt)}`,
      `SUMMARY:${escapeText(event.title)}`,
      `LOCATION:${escapeText(event.location)}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

function kindOf(value: string): EventKind {
  if (!EVENT_KINDS.includes(value as EventKind)) throw new ValidationError("Choose an event kind");
  return value as EventKind;
}

function checked(input: { kind: string; title: string; startsAt: string; endsAt: string; location?: string; sceneId?: string | null; songId?: string | null }) {
  const kind = kindOf(input.kind);
  const title = input.title.trim();
  if (!title) throw new ValidationError("An event needs a title");
  const starts = new Date(input.startsAt);
  const ends = new Date(input.endsAt);
  if (Number.isNaN(starts.getTime()) || Number.isNaN(ends.getTime()) || ends.getTime() <= starts.getTime()) {
    throw new ValidationError("The event must end after it starts");
  }
  return {
    kind,
    title,
    startsAt: starts.toISOString(),
    endsAt: ends.toISOString(),
    location: input.location?.trim() ?? "",
    sceneId: input.sceneId || null,
    songId: input.songId || null,
  };
}

export function createScheduleService(
  repository: ScheduleRepository,
  options?: { createId?: (prefix: string) => string },
) {
  const createId = options?.createId ?? newId;

  async function access(actor: Actor, licenseId: string) {
    const license = await repository.license(licenseId);
    if (!license || license.status !== "accepted") return null;
    if (!actor.tenantId || actor.tenantId !== license.producerTenantId || !actor.userId) return null;
    const role = await repository.role(license.producerTenantId, actor.userId);
    if (!role) return null;
    const assignments = await repository.assignments(license.producerTenantId, licenseId);
    const productionStaff = assignments.some((row) => row.userId === actor.userId && row.position === "staff");
    return { license, canEdit: ADMIN.has(role) || productionStaff };
  }

  async function linked(tenantId: string, licenseId: string, sceneId: string | null, songId: string | null) {
    if (sceneId) {
      const owner = await repository.sceneLicense(tenantId, sceneId);
      if (owner !== licenseId) throw new ValidationError("That scene is not in this production");
    }
    if (songId) {
      const owner = await repository.songLicense(tenantId, songId);
      if (owner !== licenseId) throw new ValidationError("That song is not in this production");
    }
  }

  return {
    async list(actor: Actor, licenseId: string) {
      const gate = await access(actor, licenseId);
      if (!gate) return null;
      const events = (await repository.events(gate.license.producerTenantId, licenseId)).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
      return {
        canEdit: gate.canEdit,
        events: events.map((event) => ({ ...event, googleUrl: googleCalendarUrl(event) })),
      };
    },
    async create(actor: Actor, licenseId: string, input: { kind: string; title: string; startsAt: string; endsAt: string; location?: string; sceneId?: string | null; songId?: string | null }) {
      const gate = await access(actor, licenseId);
      if (!gate) return null;
      if (!gate.canEdit) throw new TenantScopeError("Only production staff can edit the calendar");
      const fields = checked(input);
      await linked(gate.license.producerTenantId, licenseId, fields.sceneId, fields.songId);
      const event: ScheduleEvent = { id: createId("event"), licenseId, ...fields };
      await repository.insertEvent(gate.license.producerTenantId, event);
      return { ...event, googleUrl: googleCalendarUrl(event) };
    },
    async update(actor: Actor, licenseId: string, eventId: string, input: { kind: string; title: string; startsAt: string; endsAt: string; location?: string; sceneId?: string | null; songId?: string | null }) {
      const gate = await access(actor, licenseId);
      if (!gate) return null;
      if (!gate.canEdit) throw new TenantScopeError("Only production staff can edit the calendar");
      const fields = checked(input);
      await linked(gate.license.producerTenantId, licenseId, fields.sceneId, fields.songId);
      const event: ScheduleEvent = { id: eventId, licenseId, ...fields };
      const saved = await repository.updateEvent(gate.license.producerTenantId, event);
      return saved ? { ...event, googleUrl: googleCalendarUrl(event) } : null;
    },
    async remove(actor: Actor, licenseId: string, eventId: string) {
      const gate = await access(actor, licenseId);
      if (!gate) return null;
      if (!gate.canEdit) throw new TenantScopeError("Only production staff can edit the calendar");
      return repository.deleteEvent(gate.license.producerTenantId, licenseId, eventId);
    },
    async rotateFeed(actor: Actor, licenseId: string) {
      const gate = await access(actor, licenseId);
      if (!gate) return null;
      if (!gate.canEdit) throw new TenantScopeError("Only production staff can edit the calendar");
      const token = randomBytes(32).toString("hex");
      await repository.saveToken(gate.license.producerTenantId, licenseId, hashToken(token), token.slice(0, 8));
      return { token, prefix: token.slice(0, 8), path: `/calendars/${token}` };
    },
    async feed(token: string) {
      const row = await repository.findToken(hashToken(token));
      if (!row) return null;
      const events = (await repository.events(row.tenantId, row.licenseId)).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
      return toIcal(events);
    },
    async eventPdf(actor: Actor, licenseId: string) {
      const board = await this.list(actor, licenseId);
      if (!board) return null;
      return renderSchedulePdf(board.events);
    },
  };
}
