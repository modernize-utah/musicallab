import { isBetaSlot, isRequiredBetaSlot, type BetaSlot } from "@/lib/beta";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createId, withScope } from "@/server/db/scoped";
import type { BetaFile, BetaPackageRecord, BetaRepository, BetaSnapshot } from "@/server/beta/beta-package-service";

const scope = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };
const slow = { maxWait: 15_000, timeout: 30_000 };

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function fileOf(row: Record<string, unknown>): BetaFile | null {
  const slot = text(row.slot);
  if (!isBetaSlot(slot) || row.authorship !== "human") return null;
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    songId: typeof row.songId === "string" ? row.songId : null,
    slot,
    label: text(row.label),
    tags: Array.isArray(row.tags) ? row.tags.filter((tag): tag is string => typeof tag === "string") : [],
    pathname: text(row.pathname),
    contentType: text(row.contentType) || "application/octet-stream",
    size: typeof row.size === "number" ? row.size : 0,
    authorship: "human",
    uploadedBy: text(row.uploadedBy),
  };
}

function packageOf(row: Record<string, unknown>): BetaPackageRecord {
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    ownerAccepted: row.ownerAccepted === true,
    pmAccepted: row.pmAccepted === true,
  };
}

export function betaRepository(): BetaRepository {
  return {
    async read(projectId) {
      return withScope(scope, async (db) => {
        const project = await db.labProject.findFirst({ where: { id: projectId } });
        const songs = await db.labSong.findMany({ where: { projectId } });
        const needs = await db.labNeed.findMany({ where: { projectId } });
        const assets = await db.labAsset.findMany({ where: { projectId } });
        const betaPackage = await db.labBetaPackage.findFirst({ where: { projectId } });
        const snapshot: BetaSnapshot = {
          project: project
            ? {
                id: text(project.id),
                workflowPhase: text(project.workflowPhase),
                catalogStatus: text(project.catalogStatus),
                publicAvailable: project.publicAvailable === true,
              }
            : null,
          songs: songs.map((song) => ({ id: text(song.id), title: text(song.title) })).sort((a, b) => a.title.localeCompare(b.title)),
          needs: needs.map((need) => ({
            category: text(need.category),
            providerUserId: typeof need.providerUserId === "string" ? need.providerUserId : null,
          })),
          files: assets.map(fileOf).filter((file): file is BetaFile => file !== null),
          package: betaPackage ? packageOf(betaPackage) : null,
        };
        return snapshot;
      });
    },
    async authorshipFor(pathname) {
      return withScope(scope, async (db) => {
        const row = await db.labAsset.findFirst({ where: { pathname } });
        return row ? text(row.authorship) : null;
      });
    },
    async saveFile(file, clearAcceptance) {
      return withScope(
        scope,
        async (db) => {
          const where = isRequiredBetaSlot(file.slot)
            ? file.slot === "beta_book"
              ? { projectId: file.projectId, slot: "beta_book" }
              : { songId: file.songId, slot: file.slot }
            : null;
          const previous = where ? await db.labAsset.findFirst({ where }) : null;
          let cited = false;
          if (previous) {
            cited = Boolean(await db.labSnapAsset.findFirst({ where: { pathname: text(previous.pathname) } }));
            await db.labAsset.deleteMany({ where: { id: text(previous.id) } });
          }
          await db.labAsset.create({
            data: {
              id: file.id,
              tenantId: PLATFORM_TENANT_ID,
              projectId: file.projectId,
              label: file.label,
              tags: file.tags,
              pathname: file.pathname,
              contentType: file.contentType,
              size: file.size,
              authorship: file.authorship,
              uploadedBy: file.uploadedBy,
              slot: file.slot satisfies BetaSlot,
              songId: file.songId,
            },
          });
          if (clearAcceptance) {
            await db.labBetaPackage.updateMany({
              where: { projectId: file.projectId },
              data: { ownerAccepted: false, pmAccepted: false },
            });
          }
          return previous && !cited ? text(previous.pathname) : null;
        },
        slow,
      );
    },
    async writeFlags(projectId, state) {
      await withScope(
        scope,
        async (db) => {
          const existing = await db.labBetaPackage.findFirst({ where: { projectId } });
          if (!existing) {
            await db.labBetaPackage.create({
              data: {
                id: createId("beta"),
                tenantId: PLATFORM_TENANT_ID,
                projectId,
                ownerAccepted: state.ownerAccepted,
                pmAccepted: state.pmAccepted,
              },
            });
          } else {
            await db.labBetaPackage.updateMany({
              where: { projectId },
              data: { ownerAccepted: state.ownerAccepted, pmAccepted: state.pmAccepted },
            });
          }
          await db.labProject.updateMany({
            where: { id: projectId },
            data: { workflowPhase: state.workflowPhase, catalogStatus: state.catalogStatus },
          });
        },
        slow,
      );
    },
  };
}
