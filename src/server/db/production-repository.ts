import { withScope } from "@/server/db/scoped";
import { getPrisma } from "@/server/db/client";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type { LabAsset, AssetRepository } from "@/server/script/asset-service";
import type { LabNote, NoteRepository, NoteTarget } from "@/server/script/note-service";

const scope = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function noteOf(row: Record<string, unknown>): LabNote {
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    targetType: text(row.targetType) as NoteTarget,
    targetId: text(row.targetId),
    body: text(row.body),
    authorUserId: text(row.authorUserId),
  };
}

function tagsOf(value: unknown) {
  return Array.isArray(value) ? value.filter((tag): tag is string => typeof tag === "string") : [];
}

function assetOf(row: Record<string, unknown>, email = ""): LabAsset {
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    label: text(row.label),
    tags: tagsOf(row.tags),
    pathname: text(row.pathname),
    contentType: text(row.contentType) || "application/octet-stream",
    size: typeof row.size === "number" ? row.size : 0,
    authorship: "human",
    uploadedBy: text(row.uploadedBy),
    uploaderEmail: email,
  };
}

async function emails(userIds: string[]) {
  const unique = [...new Set(userIds.filter(Boolean))];
  if (unique.length === 0) return new Map<string, string>();
  const users = await getPrisma().user.findMany({ where: { id: { in: unique } }, select: { id: true, email: true } });
  return new Map(users.map((user) => [user.id, user.email ?? ""]));
}

async function projectIdFor(targetType: NoteTarget, targetId: string) {
  return withScope(scope, async (db) => {
    const row =
      targetType === "act"
        ? await db.labAct.findFirst({ where: { id: targetId } })
        : targetType === "scene"
          ? await db.labScene.findFirst({ where: { id: targetId } })
          : targetType === "content"
            ? await db.labContent.findFirst({ where: { id: targetId } })
            : targetType === "character"
              ? await db.labCharacter.findFirst({ where: { id: targetId } })
              : targetType === "ensemble"
                ? await db.labEnsemble.findFirst({ where: { id: targetId } })
                : await db.labSong.findFirst({ where: { id: targetId } });
    return row ? text(row.projectId) : null;
  });
}

export function noteRepository(): NoteRepository {
  return {
    async list(projectId, target) {
      return withScope(scope, async (db) => {
        const where = target ? { projectId, targetType: target.targetType, targetId: target.targetId } : { projectId };
        return (await db.labNote.findMany({ where })).map(noteOf);
      });
    },
    async find(id) {
      return withScope(scope, async (db) => {
        const row = await db.labNote.findFirst({ where: { id } });
        return row ? noteOf(row) : null;
      });
    },
    async targetProject(targetType, targetId) {
      return projectIdFor(targetType, targetId);
    },
    async create(note) {
      await withScope(scope, async (db) => {
        await db.labNote.create({ data: { ...note, tenantId: PLATFORM_TENANT_ID } });
      });
    },
    async update(note) {
      await withScope(scope, async (db) => {
        await db.labNote.updateMany({ where: { id: note.id }, data: { body: note.body } });
      });
    },
    async remove(id) {
      await withScope(scope, async (db) => {
        await db.labNote.deleteMany({ where: { id } });
      });
    },
    async deleteForTarget(targetType, targetId) {
      await withScope(scope, async (db) => {
        await db.labNote.deleteMany({ where: { targetType, targetId } });
      });
    },
  };
}

export function assetRepository(): AssetRepository {
  return {
    async list(projectId) {
      const rows = await withScope(scope, async (db) => db.labAsset.findMany({ where: { projectId, slot: null } }));
      const people = await emails(rows.map((row) => text(row.uploadedBy)));
      return rows.map((row) => assetOf(row, people.get(text(row.uploadedBy)) ?? ""));
    },
    async find(id) {
      const row = await withScope(scope, async (db) => db.labAsset.findFirst({ where: { id } }));
      if (!row) return null;
      const people = await emails([text(row.uploadedBy)]);
      return assetOf(row, people.get(text(row.uploadedBy)) ?? "");
    },
    async create(asset) {
      await withScope(scope, async (db) => {
        await db.labAsset.create({
          data: {
            id: asset.id,
            tenantId: PLATFORM_TENANT_ID,
            projectId: asset.projectId,
            label: asset.label,
            tags: asset.tags,
            pathname: asset.pathname,
            contentType: asset.contentType,
            size: asset.size,
            authorship: asset.authorship,
            uploadedBy: asset.uploadedBy,
          },
        });
      });
    },
    async update(asset) {
      await withScope(scope, async (db) => {
        await db.labAsset.updateMany({ where: { id: asset.id }, data: { label: asset.label, tags: asset.tags } });
      });
    },
    async remove(id) {
      await withScope(scope, async (db) => {
        await db.labAsset.deleteMany({ where: { id } });
      });
    },
    async pathnameCited(pathname) {
      return withScope(scope, async (db) => Boolean(await db.labSnapAsset.findFirst({ where: { pathname } })));
    },
  };
}
