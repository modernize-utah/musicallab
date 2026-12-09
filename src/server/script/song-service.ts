import { randomBytes } from "node:crypto";
import type { Actor } from "@/server/auth/actor";
import type { ScriptGate } from "@/server/script/access";
import type { NamedRef } from "@/server/script/script-service";
import type { SongBody, VersionService } from "@/server/script/version-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export type Song = {
  id: string;
  projectId: string;
  sceneId: string;
  title: string;
  description: string;
};

export type SongContent = {
  id: string;
  projectId: string;
  sceneId: string;
  kind: "dialog" | "song";
  songId: string | null;
};

export type SongSingers = { characterIds: string[]; ensembleIds: string[] };

export type ListedSong = Song & {
  actTitle: string;
  sceneTitle: string;
  actPosition: number;
  scenePosition: number;
  characters: NamedRef[];
  ensembles: NamedRef[];
};

type SceneRef = { id: string; projectId: string; title: string; position: number; actId: string };
type ActRef = { id: string; projectId: string; title: string; position: number };

export type SongCatalog = {
  songs: Song[];
  scenes: SceneRef[];
  acts: ActRef[];
  characters: NamedRef[];
  ensembles: NamedRef[];
  singers: Array<{ songId: string; characterId: string | null; ensembleId: string | null }>;
};

export type SongRepository = {
  catalog(projectId: string): Promise<SongCatalog>;
  song(id: string): Promise<Song | null>;
  scene(id: string): Promise<SceneRef | null>;
  create(song: Song): Promise<void>;
  update(song: Song): Promise<void>;
  remove(id: string): Promise<void>;
  content(id: string): Promise<SongContent | null>;
  contentsForSong(songId: string): Promise<SongContent[]>;
  link(contentId: string, songId: string | null): Promise<void>;
  replaceSingers(songId: string, projectId: string, singers: SongSingers): Promise<void>;
  characterIds(projectId: string): Promise<string[]>;
  ensembleIds(projectId: string): Promise<string[]>;
  scenesCitingCharacter(characterId: string): Promise<string[]>;
  scenesCitingEnsemble(ensembleId: string): Promise<string[]>;
};

export type SongList = { canWrite: boolean; songs: ListedSong[] };

export type SongService = {
  list(actor: Actor, projectId: string): Promise<SongList | null>;
  create(actor: Actor, projectId: string, input: { sceneId?: string; title?: string; description?: string }): Promise<Song | null>;
  update(actor: Actor, projectId: string, songId: string, input: { title?: string; description?: string }): Promise<Song | null>;
  move(actor: Actor, projectId: string, songId: string, sceneId: string): Promise<Song | null>;
  remove(actor: Actor, projectId: string, songId: string): Promise<Song | null>;
  setSingers(actor: Actor, projectId: string, songId: string, singers: SongSingers): Promise<SongSingers | null>;
  linkContent(actor: Actor, projectId: string, contentId: string, songId: string | null): Promise<SongContent | null>;
};

function createId(prefix: string) {
  return `${prefix}_${randomBytes(12).toString("base64url")}`;
}

function titleOf(value: string | undefined, current?: string) {
  const title = (value ?? current ?? "").trim();
  if (!title) {
    throw new ValidationError("Enter a title");
  }
  if (title.length > 140) {
    throw new ValidationError("Use a title of 140 characters or fewer");
  }
  return title;
}

export function createSongService(
  repository: SongRepository,
  gate: ScriptGate,
  revisions?: Pick<VersionService, "recordSong" | "assertMutable">,
): SongService {
  async function writable(actor: Actor, projectId: string) {
    const access = await gate.open(actor, projectId);
    if (!access) return null;
    if (access !== "write") {
      throw new TenantScopeError("You cannot change this project");
    }
    return access;
  }

  async function sceneInProject(projectId: string, sceneId: string) {
    const scene = await repository.scene(sceneId);
    if (!scene || scene.projectId !== projectId) {
      throw new ValidationError("That scene is not in this project");
    }
    return scene;
  }

  async function songBody(projectId: string, song: Song): Promise<SongBody> {
    const catalog = await repository.catalog(projectId);
    const links = catalog.singers.filter((row) => row.songId === song.id);
    const singers: SongBody["singers"] = [];
    for (const link of links) {
      if (link.characterId) {
        singers.push({ id: link.characterId, name: catalog.characters.find((row) => row.id === link.characterId)?.name ?? "", kind: "character" });
      } else if (link.ensembleId) {
        singers.push({ id: link.ensembleId, name: catalog.ensembles.find((row) => row.id === link.ensembleId)?.name ?? "", kind: "ensemble" });
      }
    }
    return { title: song.title, description: song.description, singers };
  }

  async function knownSingers(projectId: string, singers: SongSingers): Promise<SongSingers> {
    const [characters, ensembles] = await Promise.all([repository.characterIds(projectId), repository.ensembleIds(projectId)]);
    const characterIds = new Set(characters);
    const ensembleIds = new Set(ensembles);
    for (const id of singers.characterIds) {
      if (!characterIds.has(id)) throw new ValidationError("That character is not in this project");
    }
    for (const id of singers.ensembleIds) {
      if (!ensembleIds.has(id)) throw new ValidationError("That ensemble is not in this project");
    }
    return {
      characterIds: [...new Set(singers.characterIds)],
      ensembleIds: [...new Set(singers.ensembleIds)],
    };
  }

  return {
    async list(actor, projectId) {
      const access = await gate.open(actor, projectId);
      if (!access) return null;
      const catalog = await repository.catalog(projectId);
      const scenes = new Map(catalog.scenes.map((scene) => [scene.id, scene]));
      const acts = new Map(catalog.acts.map((act) => [act.id, act]));
      const characters = new Map(catalog.characters.map((row) => [row.id, row]));
      const ensembles = new Map(catalog.ensembles.map((row) => [row.id, row]));
      const songs = catalog.songs.map((song) => {
        const scene = scenes.get(song.sceneId);
        const act = scene ? acts.get(scene.actId) : undefined;
        const links = catalog.singers.filter((link) => link.songId === song.id);
        return {
          ...song,
          actTitle: act?.title ?? "",
          sceneTitle: scene?.title ?? "",
          actPosition: act?.position ?? 0,
          scenePosition: scene?.position ?? 0,
          characters: links.flatMap((link) => (link.characterId && characters.get(link.characterId) ? [characters.get(link.characterId)!] : [])),
          ensembles: links.flatMap((link) => (link.ensembleId && ensembles.get(link.ensembleId) ? [ensembles.get(link.ensembleId)!] : [])),
        };
      });
      songs.sort((left, right) => left.actPosition - right.actPosition || left.scenePosition - right.scenePosition || left.title.localeCompare(right.title));
      return { canWrite: access === "write", songs };
    },
    async create(actor, projectId, input) {
      if (!(await writable(actor, projectId))) return null;
      const sceneId = input.sceneId ?? "";
      await sceneInProject(projectId, sceneId);
      const song: Song = {
        id: createId("song"),
        projectId,
        sceneId,
        title: titleOf(input.title),
        description: (input.description ?? "").trim(),
      };
      await repository.create(song);
      return song;
    },
    async update(actor, projectId, songId, input) {
      if (!(await writable(actor, projectId))) return null;
      const current = await repository.song(songId);
      if (!current || current.projectId !== projectId) {
        await revisions?.assertMutable(songId);
        return null;
      }
      const next = {
        ...current,
        title: titleOf(input.title, current.title),
        description: input.description === undefined ? current.description : input.description.trim(),
      };
      const before = revisions ? await songBody(projectId, current) : null;
      await repository.update(next);
      if (revisions && before) await revisions.recordSong(projectId, songId, before, await songBody(projectId, next));
      return next;
    },
    async move(actor, projectId, songId, sceneId) {
      if (!(await writable(actor, projectId))) return null;
      const current = await repository.song(songId);
      if (!current || current.projectId !== projectId) return null;
      await sceneInProject(projectId, sceneId);
      const linked = await repository.contentsForSong(songId);
      if (linked.some((row) => row.sceneId !== sceneId)) {
        throw new ValidationError("Unlink the lyric before moving this song");
      }
      const next = { ...current, sceneId };
      await repository.update(next);
      return next;
    },
    async remove(actor, projectId, songId) {
      if (!(await writable(actor, projectId))) return null;
      const current = await repository.song(songId);
      if (!current || current.projectId !== projectId) return null;
      if ((await repository.contentsForSong(songId)).length > 0) {
        throw new ValidationError("Unlink the lyric before deleting this song");
      }
      await repository.remove(songId);
      return current;
    },
    async setSingers(actor, projectId, songId, singers) {
      if (!(await writable(actor, projectId))) return null;
      const current = await repository.song(songId);
      if (!current || current.projectId !== projectId) return null;
      const before = revisions ? await songBody(projectId, current) : null;
      const next = await knownSingers(projectId, singers);
      await repository.replaceSingers(songId, projectId, next);
      if (revisions && before) await revisions.recordSong(projectId, songId, before, await songBody(projectId, current));
      return next;
    },
    async linkContent(actor, projectId, contentId, songId) {
      if (!(await writable(actor, projectId))) return null;
      const content = await repository.content(contentId);
      if (!content || content.projectId !== projectId) return null;
      if (songId) {
        if (content.kind !== "song") {
          throw new ValidationError("Only a song lyric can link to a song");
        }
        const song = await repository.song(songId);
        if (!song || song.projectId !== projectId) {
          throw new ValidationError("That song is not in this project");
        }
        if (song.sceneId !== content.sceneId) {
          throw new ValidationError("That song is in another scene");
        }
      }
      await repository.link(contentId, songId);
      return { ...content, songId };
    },
  };
}
