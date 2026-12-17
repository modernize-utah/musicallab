import { LAB_ROLES, type LabRole } from "@/lib/lab-project";
import { withScope } from "@/server/db/scoped";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type { ChangeMark, FeedbackPacket, PacketComments, ReleaseRepository, StoredMark } from "@/server/release/release-service";
import { CHANGE_MARKS } from "@/server/release/release-service";
import { createId } from "@/server/ids";
import { text } from "@/server/db/row";

const platform = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };
const roles = new Set<string>(LAB_ROLES);
const marks = new Set<string>(CHANGE_MARKS);

function commentsOf(value: unknown): PacketComments {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { scenes: {}, songs: {} };
  const row = value as { scenes?: Record<string, unknown>; songs?: Record<string, unknown> };
  const scenes: Record<string, string> = {};
  const songs: Record<string, string> = {};
  for (const [id, comment] of Object.entries(row.scenes ?? {})) {
    if (typeof comment === "string" && comment.trim()) scenes[id] = comment;
  }
  for (const [id, comment] of Object.entries(row.songs ?? {})) {
    if (typeof comment === "string" && comment.trim()) songs[id] = comment;
  }
  return { scenes, songs };
}

function packetFrom(row: Record<string, unknown>): FeedbackPacket {
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    licenseId: text(row.licenseId),
    producerTenantId: text(row.producerTenantId),
    overall: text(row.overall),
    comments: commentsOf(row.comments),
    submittedBy: text(row.submittedBy),
  };
}

function termsFrom(row: Record<string, unknown> | undefined) {
  if (!row || text(row.kind) !== "beta") return null;
  return {
    versionId: text(row.versionId),
    kind: "beta" as const,
    minProductions: typeof row.minProductions === "number" ? row.minProductions : null,
  };
}

export function releaseRepository(): ReleaseRepository {
  return {
    async project(projectId) {
      const row = await withScope(platform, async (db) => db.labProject.findFirst({ where: { id: projectId } }));
      if (!row) return null;
      return {
        id: text(row.id),
        tenantId: text(row.tenantId),
        workflowPhase: text(row.workflowPhase),
        catalogStatus: text(row.catalogStatus),
        publicAvailable: row.publicAvailable === true,
      };
    },
    async roles(userId, projectId) {
      const rows = await withScope(platform, async (db) => db.labProjectRole.findMany({ where: { userId, projectId } }));
      return rows.map((row) => text(row.role)).filter((role): role is LabRole => roles.has(role));
    },
    async companyRole(tenantId, userId) {
      const row = await withScope({ type: "tenant", tenantId }, async (db) => db.membership.findFirst({ where: { userId } }));
      return row ? text(row.role) : null;
    },
    async license(licenseId) {
      const row = await withScope(platform, async (db) => db.labLicense.findFirst({ where: { id: licenseId } }));
      if (!row) return null;
      return {
        id: text(row.id),
        projectId: text(row.projectId),
        versionId: text(row.versionId),
        producerTenantId: text(row.producerTenantId),
        status: text(row.status),
      };
    },
    async betaTerms(projectId, versionId) {
      const row = await withScope(platform, async (db) => db.labTerms.findFirst({ where: { projectId, versionId } }));
      return termsFrom(row ?? undefined);
    },
    async currentBetaTerms(projectId) {
      const rows = await withScope(platform, async (db) => db.labTerms.findMany({ where: { projectId } }));
      const beta = rows.filter((row) => text(row.kind) === "beta");
      const confirmed = beta.find((row) => row.ownerConfirmed === true && row.pmConfirmed === true) ?? beta[0];
      return termsFrom(confirmed);
    },
    async copyOutline(producerTenantId, licenseId) {
      return withScope({ type: "tenant", tenantId: producerTenantId }, async (db) => {
        const scenes = await db.prodScene.findMany({ where: { licenseId } });
        const songs = await db.prodSong.findMany({ where: { licenseId } });
        return {
          scenes: scenes.map((row) => ({ id: text(row.sourceId), title: text(row.title) })).sort((left, right) => left.title.localeCompare(right.title)),
          songs: songs.map((row) => ({ id: text(row.sourceId), title: text(row.title) })).sort((left, right) => left.title.localeCompare(right.title)),
        };
      });
    },
    async headOutline(projectId) {
      return withScope(platform, async (db) => {
        const scenes = await db.labScene.findMany({ where: { projectId } });
        const songs = await db.labSong.findMany({ where: { projectId } });
        return {
          scenes: scenes
            .map((row) => ({ id: text(row.id), title: text(row.title), position: Number(row.position) || 0 }))
            .sort((left, right) => left.position - right.position || left.title.localeCompare(right.title))
            .map(({ id, title }) => ({ id, title })),
          songs: songs
            .map((row) => ({ id: text(row.id), title: text(row.title) }))
            .sort((left, right) => left.title.localeCompare(right.title)),
        };
      });
    },
    async requirements(projectId) {
      const row = await withScope(platform, async (db) => db.labFeedbackRequirement.findFirst({ where: { projectId } }));
      return text(row?.instructions);
    },
    async saveRequirements(projectId, tenantId, instructions) {
      await withScope(platform, async (db) => {
        const existing = await db.labFeedbackRequirement.findFirst({ where: { projectId } });
        if (existing) {
          await db.labFeedbackRequirement.updateMany({ where: { id: text(existing.id) }, data: { instructions } });
          return;
        }
        await db.labFeedbackRequirement.create({ data: { id: createId("freq"), tenantId, projectId, instructions } });
      });
    },
    async packets(projectId) {
      const rows = await withScope(platform, async (db) => db.labFeedbackPacket.findMany({ where: { projectId } }));
      return rows.map(packetFrom);
    },
    async packetByLicense(licenseId) {
      const row = await withScope(platform, async (db) => db.labFeedbackPacket.findFirst({ where: { licenseId } }));
      return row ? packetFrom(row) : null;
    },
    async savePacket(packet) {
      await withScope(platform, async (db) => {
        const data = {
          overall: packet.overall,
          comments: packet.comments,
          submittedBy: packet.submittedBy,
          producerTenantId: packet.producerTenantId,
        };
        const existing = await db.labFeedbackPacket.findFirst({ where: { licenseId: packet.licenseId } });
        if (existing) {
          await db.labFeedbackPacket.updateMany({ where: { id: text(existing.id) }, data });
          return;
        }
        await db.labFeedbackPacket.create({
          data: { id: packet.id, tenantId: packet.tenantId, projectId: packet.projectId, licenseId: packet.licenseId, ...data },
        });
      });
    },
    async packetCount(projectId, versionId) {
      return withScope(platform, async (db) => {
        const licenses = await db.labLicense.findMany({ where: { projectId, versionId } });
        const ids = new Set(licenses.map((row) => text(row.id)));
        const rows = await db.labFeedbackPacket.findMany({ where: { projectId } });
        return rows.filter((row) => ids.has(text(row.licenseId))).length;
      });
    },
    async setPhase(projectId, phase) {
      await withScope(platform, async (db) => {
        await db.labProject.updateMany({ where: { id: projectId }, data: phase });
      });
    },
    async marks(projectId) {
      const rows = await withScope(platform, async (db) => db.labChangeMark.findMany({ where: { projectId } }));
      return rows.flatMap((row) => {
        const mark = text(row.mark);
        const targetType = text(row.targetType);
        if (!marks.has(mark) || (targetType !== "scene" && targetType !== "song")) return [];
        return [{ targetType, targetId: text(row.targetId), mark: mark as ChangeMark, note: text(row.note) }];
      });
    },
    async saveMark(projectId, tenantId, mark: StoredMark) {
      await withScope(platform, async (db) => {
        const existing = await db.labChangeMark.findFirst({ where: { projectId, targetType: mark.targetType, targetId: mark.targetId } });
        const data = { mark: mark.mark, note: mark.note };
        if (existing) {
          await db.labChangeMark.updateMany({ where: { id: text(existing.id) }, data });
          return;
        }
        await db.labChangeMark.create({
          data: { id: createId("mark"), tenantId, projectId, targetType: mark.targetType, targetId: mark.targetId, ...data },
        });
      });
    },
    async confirmations(projectId) {
      const row = await withScope(platform, async (db) => db.labChangeConfirmation.findFirst({ where: { projectId } }));
      return { ownerConfirmed: row?.ownerConfirmed === true, pmConfirmed: row?.pmConfirmed === true };
    },
    async saveConfirmations(projectId, tenantId, flags) {
      await withScope(platform, async (db) => {
        const existing = await db.labChangeConfirmation.findFirst({ where: { projectId } });
        if (existing) {
          await db.labChangeConfirmation.updateMany({ where: { projectId }, data: flags });
          return;
        }
        await db.labChangeConfirmation.create({ data: { projectId, tenantId, ...flags } });
      });
    },
  };
}
