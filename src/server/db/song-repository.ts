import { createId, withScope } from "@/server/db/scoped";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type { Song, SongCatalog, SongContent, SongRepository, SongSingers } from "@/server/script/song-service";

const scope = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function positionOf(value: unknown) {
  return typeof value === "number" ? value : 0;
}

function songOf(row: Record<string, unknown>): Song {
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    sceneId: text(row.sceneId),
    title: text(row.title),
    description: text(row.description),
  };
}

function contentOf(row: Record<string, unknown>): SongContent {
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    sceneId: text(row.sceneId),
    kind: row.kind === "song" ? "song" : "dialog",
    songId: text(row.songId) || null,
  };
}

async function sceneTitles(sceneIds: string[]) {
  if (sceneIds.length === 0) return [];
  return withScope(scope, async (db) => {
    const rows = await db.labScene.findMany({ where: { id: { in: sceneIds } } });
    return rows.map((row) => text(row.title)).filter(Boolean);
  });
}

export function songRepository(): SongRepository {
  return {
    async catalog(projectId) {
      return withScope(scope, async (db) => {
        const [songs, scenes, acts, characters, ensembles, characterLinks, ensembleLinks] = await Promise.all([
          db.labSong.findMany({ where: { projectId } }),
          db.labScene.findMany({ where: { projectId } }),
          db.labAct.findMany({ where: { projectId } }),
          db.labCharacter.findMany({ where: { projectId } }),
          db.labEnsemble.findMany({ where: { projectId } }),
          db.labSongCharacter.findMany({ where: { projectId } }),
          db.labSongEnsemble.findMany({ where: { projectId } }),
        ]);
        const catalog: SongCatalog = {
          songs: songs.map(songOf),
          scenes: scenes.map((row) => ({
            id: text(row.id),
            projectId: text(row.projectId),
            title: text(row.title),
            position: positionOf(row.position),
            actId: text(row.actId),
          })),
          acts: acts.map((row) => ({
            id: text(row.id),
            projectId: text(row.projectId),
            title: text(row.title),
            position: positionOf(row.position),
          })),
          characters: characters.map((row) => ({ id: text(row.id), name: text(row.name) })),
          ensembles: ensembles.map((row) => ({ id: text(row.id), name: text(row.name) })),
          singers: [
            ...characterLinks.map((row) => ({ songId: text(row.songId), characterId: text(row.characterId) || null, ensembleId: null })),
            ...ensembleLinks.map((row) => ({ songId: text(row.songId), characterId: null, ensembleId: text(row.ensembleId) || null })),
          ],
        };
        return catalog;
      });
    },
    async song(id) {
      return withScope(scope, async (db) => {
        const row = await db.labSong.findFirst({ where: { id } });
        return row ? songOf(row) : null;
      });
    },
    async scene(id) {
      return withScope(scope, async (db) => {
        const row = await db.labScene.findFirst({ where: { id } });
        if (!row) return null;
        return {
          id: text(row.id),
          projectId: text(row.projectId),
          title: text(row.title),
          position: positionOf(row.position),
          actId: text(row.actId),
        };
      });
    },
    async create(song) {
      await withScope(scope, async (db) => {
        await db.labSong.create({ data: { ...song, tenantId: PLATFORM_TENANT_ID } });
      });
    },
    async update(song) {
      await withScope(scope, async (db) => {
        await db.labSong.updateMany({
          where: { id: song.id },
          data: { title: song.title, description: song.description, sceneId: song.sceneId },
        });
      });
    },
    async remove(id) {
      await withScope(scope, async (db) => {
        await db.labSongCharacter.deleteMany({ where: { songId: id } });
        await db.labSongEnsemble.deleteMany({ where: { songId: id } });
        await db.labSong.deleteMany({ where: { id } });
      });
    },
    async content(id) {
      return withScope(scope, async (db) => {
        const row = await db.labContent.findFirst({ where: { id } });
        return row ? contentOf(row) : null;
      });
    },
    async contentsForSong(songId) {
      return withScope(scope, async (db) => (await db.labContent.findMany({ where: { songId } })).map(contentOf));
    },
    async link(contentId, songId) {
      await withScope(scope, async (db) => {
        if (songId) {
          await db.labContent.updateMany({ where: { songId, NOT: { id: contentId } }, data: { songId: null } });
        }
        await db.labContent.updateMany({ where: { id: contentId }, data: { songId } });
      });
    },
    async replaceSingers(songId, projectId, singers: SongSingers) {
      await withScope(scope, async (db) => {
        await db.labSongCharacter.deleteMany({ where: { songId } });
        await db.labSongEnsemble.deleteMany({ where: { songId } });
        for (const characterId of singers.characterIds) {
          await db.labSongCharacter.create({
            data: { id: createId("sgc"), tenantId: PLATFORM_TENANT_ID, projectId, songId, characterId },
          });
        }
        for (const ensembleId of singers.ensembleIds) {
          await db.labSongEnsemble.create({
            data: { id: createId("sge"), tenantId: PLATFORM_TENANT_ID, projectId, songId, ensembleId },
          });
        }
      });
    },
    async characterIds(projectId) {
      return withScope(scope, async (db) => (await db.labCharacter.findMany({ where: { projectId } })).map((row) => text(row.id)));
    },
    async ensembleIds(projectId) {
      return withScope(scope, async (db) => (await db.labEnsemble.findMany({ where: { projectId } })).map((row) => text(row.id)));
    },
    async scenesCitingCharacter(characterId) {
      const sceneIds = await withScope(scope, async (db) => {
        const links = await db.labSongCharacter.findMany({ where: { characterId } });
        const songIds = links.map((row) => text(row.songId)).filter(Boolean);
        if (songIds.length === 0) return [];
        const songs = await db.labSong.findMany({ where: { id: { in: songIds } } });
        return [...new Set(songs.map((row) => text(row.sceneId)).filter(Boolean))];
      });
      return sceneTitles(sceneIds);
    },
    async scenesCitingEnsemble(ensembleId) {
      const sceneIds = await withScope(scope, async (db) => {
        const links = await db.labSongEnsemble.findMany({ where: { ensembleId } });
        const songIds = links.map((row) => text(row.songId)).filter(Boolean);
        if (songIds.length === 0) return [];
        const songs = await db.labSong.findMany({ where: { id: { in: songIds } } });
        return [...new Set(songs.map((row) => text(row.sceneId)).filter(Boolean))];
      });
      return sceneTitles(sceneIds);
    },
  };
}
