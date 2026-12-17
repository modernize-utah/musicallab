import { getPrisma } from "@/server/db/client";
import type { PersonRelationship } from "@/lib/minors";
import { withScope, type ScopedClient } from "@/server/db/scoped";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type {
  ApplicationRecord,
  AuditionRecord,
  AuditionRepository,
  CastRecord,
  NoteRecord,
  PlacementRecord,
} from "@/server/productions/audition-service";
import { createId } from "@/server/ids";
import { text } from "@/server/db/row";

const platform = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };

function day(value: unknown) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return typeof value === "string" && value ? value.slice(0, 10) : null;
}

function iso(value: unknown) {
  return value instanceof Date ? value.toISOString() : text(value);
}

function kind(value: unknown): PersonRelationship["kind"] {
  return value === "parent" || value === "sibling" ? value : "guardian";
}

async function withStaff<T>(tenantId: string, run: (db: ScopedClient) => Promise<T>) {
  return withScope({ type: "tenant", tenantId }, async (db) => {
    await db.$executeRaw`SELECT set_config('app.production_staff', ${"1"}, true)`;
    return run(db);
  });
}

async function questionsOf(db: ScopedClient, auditionId: string) {
  const rows = await db.prodAuditionQuestion.findMany({ where: { auditionId } });
  return rows
    .map((row) => ({
      id: text(row.id),
      prompt: text(row.prompt),
      required: row.required === true,
      position: typeof row.position === "number" ? row.position : 0,
    }))
    .sort((left, right) => left.position - right.position);
}

async function applicationFrom(db: ScopedClient, row: Record<string, unknown>): Promise<ApplicationRecord> {
  const answers = await db.prodApplicationAnswer.findMany({ where: { applicationId: text(row.id) } });
  return {
    id: text(row.id),
    auditionId: text(row.auditionId),
    userId: text(row.userId),
    status: row.status === "seen" ? "seen" : "submitted",
    videoPathname: text(row.videoPathname),
    answers: answers.map((answer) => ({ questionId: text(answer.questionId), body: text(answer.body) })),
  };
}

export function auditionRepository(): AuditionRepository {
  return {
    async license(id) {
      const row = await withScope(platform, async (db) => db.labLicense.findFirst({ where: { id } }));
      if (!row) return null;
      const producerTenantId = text(row.producerTenantId);
      const status = text(row.status);
      const tenant = await withScope({ type: "tenant", tenantId: producerTenantId }, async (db) => db.tenant.findFirst());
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
    async birthDate(userId) {
      const row = await withScope({ type: "user", userId }, async (db) => db.userProfile.findFirst());
      return day(row?.birthDate);
    },
    async relationships(tenantId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodRelationship.findMany());
      return rows.map((row) => ({ kind: kind(row.kind), fromUserId: text(row.fromUserId), toUserId: text(row.toUserId) }));
    },
    async policies() {
      const rows = await withScope(platform, async (db) => db.minorPolicy.findMany());
      return rows.map((row) => ({
        state: text(row.state),
        guardianRequiredUnder: typeof row.guardianRequiredUnder === "number" ? row.guardianRequiredUnder : 18,
        chatLimited: row.chatLimited !== false,
      }));
    },
    async character(tenantId, characterId) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) => db.prodCharacter.findFirst({ where: { id: characterId } }));
      return row ? { id: text(row.id), licenseId: text(row.licenseId), name: text(row.name) } : null;
    },
    async characters(tenantId, licenseId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodCharacter.findMany({ where: { licenseId } }));
      return rows.map((row) => ({ id: text(row.id), name: text(row.name) }));
    },
    async insertAudition(tenantId, audition) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodAudition.create({
          data: {
            id: audition.id,
            tenantId,
            licenseId: audition.licenseId,
            title: audition.title,
            opensAt: new Date(audition.opensAt),
            closesAt: new Date(audition.closesAt),
            videoAllowed: audition.videoAllowed,
          },
        });
        for (const question of audition.questions) {
          await db.prodAuditionQuestion.create({
            data: { id: question.id, tenantId, auditionId: audition.id, prompt: question.prompt, required: question.required, position: question.position },
          });
        }
      });
    },
    async audition(tenantId, auditionId) {
      return withScope({ type: "tenant", tenantId }, async (db) => {
        const row = await db.prodAudition.findFirst({ where: { id: auditionId } });
        if (!row) return null;
        const record: AuditionRecord = {
          id: text(row.id),
          licenseId: text(row.licenseId),
          title: text(row.title),
          opensAt: iso(row.opensAt),
          closesAt: iso(row.closesAt),
          videoAllowed: row.videoAllowed === true,
          questions: await questionsOf(db, auditionId),
        };
        return record;
      });
    },
    async insertApplication(tenantId, application) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodApplication.create({
          data: {
            id: application.id,
            tenantId,
            auditionId: application.auditionId,
            userId: application.userId,
            status: application.status,
            videoPathname: application.videoPathname,
          },
        });
        for (const answer of application.answers) {
          await db.prodApplicationAnswer.create({
            data: { id: createId("answer"), tenantId, applicationId: application.id, questionId: answer.questionId, body: answer.body },
          });
        }
      });
    },
    async applicationByUser(tenantId, auditionId, userId) {
      return withScope({ type: "tenant", tenantId }, async (db) => {
        const row = await db.prodApplication.findFirst({ where: { auditionId, userId } });
        return row ? applicationFrom(db, row) : null;
      });
    },
    async application(tenantId, applicationId) {
      return withScope({ type: "tenant", tenantId }, async (db) => {
        const row = await db.prodApplication.findFirst({ where: { id: applicationId } });
        return row ? applicationFrom(db, row) : null;
      });
    },
    async applications(tenantId, auditionId) {
      return withScope({ type: "tenant", tenantId }, async (db) => {
        const rows = await db.prodApplication.findMany({ where: { auditionId } });
        return Promise.all(rows.map((row) => applicationFrom(db, row)));
      });
    },
    async markSeen(tenantId, applicationId) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodApplication.updateMany({ where: { id: applicationId }, data: { status: "seen" } });
      });
    },
    async insertNote(tenantId, note) {
      await withStaff(tenantId, async (db) => {
        await db.prodAuditionNote.create({
          data: { id: note.id, tenantId, applicationId: note.applicationId, authorUserId: note.authorUserId, body: note.body },
        });
      });
    },
    async notes(tenantId, applicationId) {
      const rows = await withStaff(tenantId, async (db) => db.prodAuditionNote.findMany({ where: { applicationId } }));
      return rows.map((row) => ({ id: text(row.id), applicationId: text(row.applicationId), authorUserId: text(row.authorUserId), body: text(row.body) }));
    },
    async insertCast(tenantId, cast) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        await db.prodCast.create({ data: { id: cast.id, tenantId, licenseId: cast.licenseId, name: cast.name, position: cast.position } });
      });
    },
    async casts(tenantId, licenseId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodCast.findMany({ where: { licenseId } }));
      return rows
        .map((row) => ({ id: text(row.id), licenseId: text(row.licenseId), name: text(row.name), position: typeof row.position === "number" ? row.position : 0 }))
        .sort((left, right) => left.position - right.position);
    },
    async cast(tenantId, castId) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) => db.prodCast.findFirst({ where: { id: castId } }));
      return row ? { id: text(row.id), licenseId: text(row.licenseId), name: text(row.name), position: typeof row.position === "number" ? row.position : 0 } : null;
    },
    async insertPlacement(tenantId, placement) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        const existing = await db.prodPlacement.findFirst({
          where: { castId: placement.castId, userId: placement.userId, characterId: placement.characterId, understudy: placement.understudy },
        });
        if (existing) return;
        await db.prodPlacement.create({
          data: {
            id: placement.id,
            tenantId,
            castId: placement.castId,
            userId: placement.userId,
            characterId: placement.characterId,
            understudy: placement.understudy,
          },
        });
      });
    },
    async placements(tenantId, castId) {
      const rows = await withScope({ type: "tenant", tenantId }, async (db) => db.prodPlacement.findMany({ where: { castId } }));
      return rows.map((row) => ({
        id: text(row.id),
        castId: text(row.castId),
        userId: text(row.userId),
        characterId: text(row.characterId),
        understudy: row.understudy === true,
      }));
    },
    async ensureCastAssignment(tenantId, licenseId, userId) {
      await withScope({ type: "tenant", tenantId }, async (db) => {
        const existing = await db.prodAssignment.findFirst({ where: { licenseId, userId, position: "cast" } });
        if (existing) return;
        await db.prodAssignment.create({ data: { id: createId("assign"), tenantId, licenseId, userId, position: "cast" } });
      });
    },
    async profile(userId) {
      const user = await getPrisma().user.findFirst({ where: { id: userId }, select: { name: true, email: true } });
      return withScope({ type: "user", userId }, async (db) => {
        const row = await db.userProfile.findFirst();
        const media = await db.profileMedia.findMany();
        return {
          name: user?.name ?? "",
          email: user?.email ?? "",
          vocalRange: text(row?.vocalRange),
          training: text(row?.training),
          interests: text(row?.interests),
          media: media.map((item) => ({ kind: text(item.kind), url: text(item.url), pathname: text(item.pathname) })),
        };
      });
    },
  };
}

export type { CastRecord, NoteRecord, PlacementRecord };
