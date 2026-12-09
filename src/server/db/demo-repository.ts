import { isDemoSlot, type DemoSlot } from "@/lib/demo";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createId, withScope } from "@/server/db/scoped";
import type { DemoFile, DemoPackageRecord, DemoRepository, DemoSnapshot } from "@/server/demo/demo-package-service";

const scope = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };
const slow = { maxWait: 15_000, timeout: 30_000 };

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function fileOf(row: Record<string, unknown>): DemoFile | null {
  const slot = text(row.slot);
  if (!isDemoSlot(slot)) return null;
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    songId: typeof row.songId === "string" ? row.songId : null,
    slot,
    label: text(row.label),
    pathname: text(row.pathname),
    contentType: text(row.contentType) || "application/octet-stream",
    size: typeof row.size === "number" ? row.size : 0,
    authorship: row.authorship === "ai_demo" ? "ai_demo" : "human",
    uploadedBy: text(row.uploadedBy),
  };
}

function packageOf(row: Record<string, unknown>): DemoPackageRecord {
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    ownerAccepted: row.ownerAccepted === true,
    pmAccepted: row.pmAccepted === true,
  };
}

export function demoRepository(): DemoRepository {
  return {
    async read(projectId) {
      return withScope(scope, async (db) => {
        const project = await db.labProject.findFirst({ where: { id: projectId } });
        const songs = await db.labSong.findMany({ where: { projectId } });
        const needs = await db.labNeed.findMany({ where: { projectId } });
        const assets = await db.labAsset.findMany({ where: { projectId } });
        const demoPackage = await db.labDemoPackage.findFirst({ where: { projectId } });
        const snapshot: DemoSnapshot = {
          project: project
            ? { id: text(project.id), workflowPhase: text(project.workflowPhase), catalogStatus: text(project.catalogStatus) }
            : null,
          songs: songs.map((song) => ({ id: text(song.id), title: text(song.title) })).sort((a, b) => a.title.localeCompare(b.title)),
          needs: needs.map((need) => ({
            category: text(need.category),
            providerUserId: typeof need.providerUserId === "string" ? need.providerUserId : null,
          })),
          files: assets.map(fileOf).filter((file): file is DemoFile => file !== null),
          package: demoPackage ? packageOf(demoPackage) : null,
        };
        return snapshot;
      });
    },
    async saveFile(file, clearAcceptance) {
      return withScope(
        scope,
        async (db) => {
          const where =
            file.slot === "book"
              ? { projectId: file.projectId, slot: "book" }
              : file.slot === "notation"
                ? null
                : { songId: file.songId, slot: file.slot };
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
              tags: [],
              pathname: file.pathname,
              contentType: file.contentType,
              size: file.size,
              authorship: file.authorship,
              uploadedBy: file.uploadedBy,
              slot: file.slot satisfies DemoSlot,
              songId: file.songId,
            },
          });
          if (clearAcceptance) {
            await db.labDemoPackage.updateMany({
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
          const existing = await db.labDemoPackage.findFirst({ where: { projectId } });
          if (!existing) {
            await db.labDemoPackage.create({
              data: {
                id: createId("demo"),
                tenantId: PLATFORM_TENANT_ID,
                projectId,
                ownerAccepted: state.ownerAccepted,
                pmAccepted: state.pmAccepted,
              },
            });
          } else {
            await db.labDemoPackage.updateMany({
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
