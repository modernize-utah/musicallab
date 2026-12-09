import { createId, withScope } from "@/server/db/scoped";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type { Head, SceneBody, SceneRevision, SongBody, SongRevision, VersionRepository, VersionSummary } from "@/server/script/version-service";

const scope = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };
const slow = { maxWait: 15_000, timeout: 30_000 };

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function number(value: unknown) {
  return typeof value === "number" ? value : 0;
}

function tags(value: unknown) {
  return Array.isArray(value) ? value.filter((tag): tag is string => typeof tag === "string") : [];
}

function sceneBody(value: unknown, title: string): SceneBody {
  if (!value || typeof value !== "object") {
    return { title, lines: [], presence: { characterIds: [], ensembleIds: [], locationIds: [] } };
  }
  return value as SceneBody;
}

function singers(value: unknown): SongBody["singers"] {
  return Array.isArray(value) ? (value as SongBody["singers"]) : [];
}

export function versionRepository(): VersionRepository {
  return {
    async capture(projectId, draft) {
      return withScope(scope, async (db) => {
        const [acts, scenes, contents, songs, characters, ensembles, locations, credits, notes, assets, sceneCharacters, sceneEnsembles, sceneLocations, songCharacters, songEnsembles, sceneRevisions, songRevisions, versions] = await Promise.all([
          db.labAct.findMany({ where: { projectId } }),
          db.labScene.findMany({ where: { projectId } }),
          db.labContent.findMany({ where: { projectId } }),
          db.labSong.findMany({ where: { projectId } }),
          db.labCharacter.findMany({ where: { projectId } }),
          db.labEnsemble.findMany({ where: { projectId } }),
          db.labLocation.findMany({ where: { projectId } }),
          db.labCredit.findMany({ where: { projectId } }),
          db.labNote.findMany({ where: { projectId } }),
          db.labAsset.findMany({ where: { projectId } }),
          db.labSceneCharacter.findMany({ where: { projectId } }),
          db.labSceneEnsemble.findMany({ where: { projectId } }),
          db.labSceneLocation.findMany({ where: { projectId } }),
          db.labSongCharacter.findMany({ where: { projectId } }),
          db.labSongEnsemble.findMany({ where: { projectId } }),
          db.labSceneRevision.findMany({ where: { projectId } }),
          db.labSongRevision.findMany({ where: { projectId } }),
          db.labProjectVersion.findMany({ where: { projectId } }),
        ]);
        const versionNumber = versions.reduce((max, row) => Math.max(max, number(row.number)), 0) + 1;
        const sceneRevisionIds = latest(sceneRevisions, "sceneId");
        const songRevisionIds = latest(songRevisions, "songId");
        await db.labProjectVersion.create({
          data: {
            id: draft.id,
            tenantId: PLATFORM_TENANT_ID,
            projectId,
            number: versionNumber,
            label: draft.label,
            createdBy: draft.createdBy,
            sceneRevisionIds,
            songRevisionIds,
          },
        });
        for (const row of acts) {
          await db.labSnapAct.create({ data: { id: createId("snap"), tenantId: PLATFORM_TENANT_ID, projectId, versionId: draft.id, sourceActId: text(row.id), title: text(row.title), position: number(row.position) } });
        }
        for (const row of scenes) {
          await db.labSnapScene.create({ data: { id: createId("snap"), tenantId: PLATFORM_TENANT_ID, projectId, versionId: draft.id, sourceSceneId: text(row.id), sourceActId: text(row.actId), title: text(row.title), position: number(row.position) } });
        }
        for (const row of contents) {
          await db.labSnapContent.create({ data: { id: createId("snap"), tenantId: PLATFORM_TENANT_ID, projectId, versionId: draft.id, sourceContentId: text(row.id), sourceSceneId: text(row.sceneId), kind: text(row.kind) === "song" ? "song" : "dialog", body: text(row.body), position: number(row.position), sourceSongId: text(row.songId) || null } });
        }
        for (const row of songs) {
          await db.labSnapSong.create({ data: { id: createId("snap"), tenantId: PLATFORM_TENANT_ID, projectId, versionId: draft.id, sourceSongId: text(row.id), sourceSceneId: text(row.sceneId), title: text(row.title), description: text(row.description) } });
        }
        for (const row of characters) {
          await db.labSnapCharacter.create({ data: { id: createId("snap"), tenantId: PLATFORM_TENANT_ID, projectId, versionId: draft.id, sourceCharacterId: text(row.id), name: text(row.name), description: text(row.description) } });
        }
        for (const row of ensembles) {
          await db.labSnapEnsemble.create({ data: { id: createId("snap"), tenantId: PLATFORM_TENANT_ID, projectId, versionId: draft.id, sourceEnsembleId: text(row.id), name: text(row.name), description: text(row.description) } });
        }
        for (const row of locations) {
          await db.labSnapLocation.create({ data: { id: createId("snap"), tenantId: PLATFORM_TENANT_ID, projectId, versionId: draft.id, sourceLocationId: text(row.id), name: text(row.name), description: text(row.description) } });
        }
        for (const row of credits) {
          await db.labSnapCredit.create({ data: { id: createId("snap"), tenantId: PLATFORM_TENANT_ID, projectId, versionId: draft.id, sourceCreditId: text(row.id), kind: text(row.kind) || "other", name: text(row.name), userId: text(row.userId) || null, detail: text(row.detail), position: number(row.position) } });
        }
        for (const row of notes) {
          await db.labSnapNote.create({ data: { id: createId("snap"), tenantId: PLATFORM_TENANT_ID, projectId, versionId: draft.id, sourceNoteId: text(row.id), targetType: text(row.targetType) || "scene", targetId: text(row.targetId), body: text(row.body), authorUserId: text(row.authorUserId) } });
        }
        for (const row of assets) {
          await db.labSnapAsset.create({ data: { id: createId("snap"), tenantId: PLATFORM_TENANT_ID, projectId, versionId: draft.id, sourceAssetId: text(row.id), label: text(row.label), tags: tags(row.tags), pathname: text(row.pathname), contentType: text(row.contentType) || "application/octet-stream", size: number(row.size), authorship: "human", uploadedBy: text(row.uploadedBy) } });
        }
        for (const row of sceneCharacters) {
          await db.labSnapSceneCharacter.create({ data: { id: createId("snap"), tenantId: PLATFORM_TENANT_ID, projectId, versionId: draft.id, sourceId: text(row.id), sourceSceneId: text(row.sceneId), sourceCharacterId: text(row.characterId) } });
        }
        for (const row of sceneEnsembles) {
          await db.labSnapSceneEnsemble.create({ data: { id: createId("snap"), tenantId: PLATFORM_TENANT_ID, projectId, versionId: draft.id, sourceId: text(row.id), sourceSceneId: text(row.sceneId), sourceEnsembleId: text(row.ensembleId) } });
        }
        for (const row of sceneLocations) {
          await db.labSnapSceneLocation.create({ data: { id: createId("snap"), tenantId: PLATFORM_TENANT_ID, projectId, versionId: draft.id, sourceId: text(row.id), sourceSceneId: text(row.sceneId), sourceLocationId: text(row.locationId) } });
        }
        for (const row of songCharacters) {
          await db.labSnapSongCharacter.create({ data: { id: createId("snap"), tenantId: PLATFORM_TENANT_ID, projectId, versionId: draft.id, sourceId: text(row.id), sourceSongId: text(row.songId), sourceCharacterId: text(row.characterId) } });
        }
        for (const row of songEnsembles) {
          await db.labSnapSongEnsemble.create({ data: { id: createId("snap"), tenantId: PLATFORM_TENANT_ID, projectId, versionId: draft.id, sourceId: text(row.id), sourceSongId: text(row.songId), sourceEnsembleId: text(row.ensembleId) } });
        }
        return { id: draft.id, number: versionNumber };
      }, slow);
    },
    async list(projectId) {
      return withScope(scope, async (db) => {
        const rows = await db.labProjectVersion.findMany({ where: { projectId } });
        return rows
          .map((row) => ({ id: text(row.id), number: number(row.number), label: text(row.label) }))
          .sort((left, right) => left.number - right.number);
      });
    },
    async read(versionId) {
      return withScope(scope, async (db) => {
        const version = await db.labProjectVersion.findFirst({ where: { id: versionId } });
        if (!version) return null;
        const [acts, scenes, contents, songs, characters, ensembles, locations, credits, notes, assets, sceneCharacters, sceneEnsembles, sceneLocations, songCharacters, songEnsembles] = await Promise.all([
          db.labSnapAct.findMany({ where: { versionId } }),
          db.labSnapScene.findMany({ where: { versionId } }),
          db.labSnapContent.findMany({ where: { versionId } }),
          db.labSnapSong.findMany({ where: { versionId } }),
          db.labSnapCharacter.findMany({ where: { versionId } }),
          db.labSnapEnsemble.findMany({ where: { versionId } }),
          db.labSnapLocation.findMany({ where: { versionId } }),
          db.labSnapCredit.findMany({ where: { versionId } }),
          db.labSnapNote.findMany({ where: { versionId } }),
          db.labSnapAsset.findMany({ where: { versionId } }),
          db.labSnapSceneCharacter.findMany({ where: { versionId } }),
          db.labSnapSceneEnsemble.findMany({ where: { versionId } }),
          db.labSnapSceneLocation.findMany({ where: { versionId } }),
          db.labSnapSongCharacter.findMany({ where: { versionId } }),
          db.labSnapSongEnsemble.findMany({ where: { versionId } }),
        ]);
        const head: Head = {
          acts: acts.map((row) => ({ id: text(row.sourceActId), title: text(row.title), position: number(row.position) })),
          scenes: scenes.map((row) => ({ id: text(row.sourceSceneId), actId: text(row.sourceActId), title: text(row.title), position: number(row.position) })),
          contents: contents.map((row) => ({ id: text(row.sourceContentId), sceneId: text(row.sourceSceneId), kind: text(row.kind), body: text(row.body), position: number(row.position), songId: text(row.sourceSongId) || null })),
          songs: songs.map((row) => ({ id: text(row.sourceSongId), sceneId: text(row.sourceSceneId), title: text(row.title), description: text(row.description) })),
          characters: characters.map((row) => ({ id: text(row.sourceCharacterId), name: text(row.name), description: text(row.description) })),
          ensembles: ensembles.map((row) => ({ id: text(row.sourceEnsembleId), name: text(row.name), description: text(row.description) })),
          locations: locations.map((row) => ({ id: text(row.sourceLocationId), name: text(row.name), description: text(row.description) })),
          credits: credits.map((row) => ({ id: text(row.sourceCreditId), kind: text(row.kind), name: text(row.name), userId: text(row.userId) || null, detail: text(row.detail), position: number(row.position) })),
          notes: notes.map((row) => ({ id: text(row.sourceNoteId), targetType: text(row.targetType), targetId: text(row.targetId), body: text(row.body), authorUserId: text(row.authorUserId) })),
          assets: assets.map((row) => ({ id: text(row.sourceAssetId), label: text(row.label), tags: tags(row.tags), pathname: text(row.pathname), contentType: text(row.contentType), size: number(row.size), authorship: text(row.authorship), uploadedBy: text(row.uploadedBy) })),
          sceneCharacters: sceneCharacters.map((row) => ({ id: text(row.sourceId), sceneId: text(row.sourceSceneId), characterId: text(row.sourceCharacterId) })),
          sceneEnsembles: sceneEnsembles.map((row) => ({ id: text(row.sourceId), sceneId: text(row.sourceSceneId), ensembleId: text(row.sourceEnsembleId) })),
          sceneLocations: sceneLocations.map((row) => ({ id: text(row.sourceId), sceneId: text(row.sourceSceneId), locationId: text(row.sourceLocationId) })),
          songCharacters: songCharacters.map((row) => ({ id: text(row.sourceId), songId: text(row.sourceSongId), characterId: text(row.sourceCharacterId) })),
          songEnsembles: songEnsembles.map((row) => ({ id: text(row.sourceId), songId: text(row.sourceSongId), ensembleId: text(row.sourceEnsembleId) })),
        };
        const summary: VersionSummary & { projectId: string } = { id: text(version.id), projectId: text(version.projectId), number: number(version.number), label: text(version.label) };
        return { version: summary, head };
      }, slow);
    },
    async isSnapshotId(id) {
      if (!id.startsWith("snap_")) return false;
      return withScope(scope, async (db) => {
        const found = await Promise.all([
          db.labSnapAct.findFirst({ where: { id } }),
          db.labSnapScene.findFirst({ where: { id } }),
          db.labSnapContent.findFirst({ where: { id } }),
          db.labSnapSong.findFirst({ where: { id } }),
          db.labSnapCharacter.findFirst({ where: { id } }),
          db.labSnapEnsemble.findFirst({ where: { id } }),
          db.labSnapLocation.findFirst({ where: { id } }),
          db.labSnapCredit.findFirst({ where: { id } }),
          db.labSnapNote.findFirst({ where: { id } }),
          db.labSnapAsset.findFirst({ where: { id } }),
        ]);
        return found.some(Boolean);
      });
    },
    async sceneRevisions(sceneId) {
      return withScope(scope, async (db) => {
        const rows = await db.labSceneRevision.findMany({ where: { sceneId } });
        return rows
          .map((row): SceneRevision => ({
            id: text(row.id),
            sceneId: text(row.sceneId),
            projectId: text(row.projectId),
            number: number(row.number),
            title: text(row.title),
            content: sceneBody(row.contentJson, text(row.title)),
          }))
          .sort((left, right) => left.number - right.number);
      });
    },
    async songRevisions(songId) {
      return withScope(scope, async (db) => {
        const rows = await db.labSongRevision.findMany({ where: { songId } });
        return rows
          .map((row): SongRevision => ({
            id: text(row.id),
            songId: text(row.songId),
            projectId: text(row.projectId),
            number: number(row.number),
            title: text(row.title),
            description: text(row.description),
            singers: singers(row.singerJson),
          }))
          .sort((left, right) => left.number - right.number);
      });
    },
    async addSceneRevision(revision) {
      await withScope(scope, async (db) => {
        await db.labSceneRevision.create({
          data: {
            id: revision.id,
            tenantId: PLATFORM_TENANT_ID,
            projectId: revision.projectId,
            sceneId: revision.sceneId,
            number: revision.number,
            title: revision.title,
            contentJson: revision.content,
          },
        });
      }, slow);
    },
    async addSongRevision(revision) {
      await withScope(scope, async (db) => {
        await db.labSongRevision.create({
          data: {
            id: revision.id,
            tenantId: PLATFORM_TENANT_ID,
            projectId: revision.projectId,
            songId: revision.songId,
            number: revision.number,
            title: revision.title,
            description: revision.description,
            singerJson: revision.singers,
          },
        });
      }, slow);
    },
    async pathnameCited(pathname) {
      return withScope(scope, async (db) => Boolean(await db.labSnapAsset.findFirst({ where: { pathname } })));
    },
  };
}

function latest(rows: Array<Record<string, unknown>>, key: "sceneId" | "songId") {
  const best = new Map<string, { id: string; number: number }>();
  for (const row of rows) {
    const group = text(row[key]);
    const id = text(row.id);
    const value = number(row.number);
    if (!group || !id) continue;
    const current = best.get(group);
    if (!current || value > current.number) best.set(group, { id, number: value });
  }
  return [...best.values()].map((row) => row.id);
}
