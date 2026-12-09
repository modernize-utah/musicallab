import type { LabRole } from "@/lib/lab-project";
import type { Actor } from "@/server/auth/actor";
import { createId } from "@/server/db/scoped";
import { interpolateScript } from "@/lib/script-text";
import type { ScriptGate } from "@/server/script/access";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export type SceneBody = {
  title: string;
  lines: Array<{ id: string; kind: string; body: string; rendered: string; position: number; songId: string | null }>;
  presence: { characterIds: string[]; ensembleIds: string[]; locationIds: string[] };
};

export type SongBody = {
  title: string;
  description: string;
  singers: Array<{ id: string; name: string; kind: "character" | "ensemble" }>;
};

export type Head = {
  acts: Array<{ id: string; title: string; position: number }>;
  scenes: Array<{ id: string; actId: string; title: string; position: number }>;
  contents: Array<{ id: string; sceneId: string; kind: string; body: string; position: number; songId: string | null }>;
  songs: Array<{ id: string; sceneId: string; title: string; description: string }>;
  characters: Array<{ id: string; name: string; description: string }>;
  ensembles: Array<{ id: string; name: string; description: string }>;
  locations: Array<{ id: string; name: string; description: string }>;
  credits: Array<{ id: string; kind: string; name: string; userId: string | null; detail: string; position: number }>;
  notes: Array<{ id: string; targetType: string; targetId: string; body: string; authorUserId: string }>;
  assets: Array<{ id: string; label: string; tags: string[]; pathname: string; contentType: string; size: number; authorship: string; uploadedBy: string }>;
  sceneCharacters: Array<{ id: string; sceneId: string; characterId: string }>;
  sceneEnsembles: Array<{ id: string; sceneId: string; ensembleId: string }>;
  sceneLocations: Array<{ id: string; sceneId: string; locationId: string }>;
  songCharacters: Array<{ id: string; songId: string; characterId: string }>;
  songEnsembles: Array<{ id: string; songId: string; ensembleId: string }>;
};

export type FrozenLine = { sourceId: string; kind: string; body: string; rendered: string };
export type FrozenScene = { sourceId: string; title: string; lines: FrozenLine[] };
export type FrozenAct = { sourceId: string; title: string; scenes: FrozenScene[] };
export type FrozenSong = { sourceId: string; title: string; description: string; singers: string[] };
export type FrozenVersion = {
  id: string;
  projectId: string;
  number: number;
  label: string;
  acts: FrozenAct[];
  songs: FrozenSong[];
  characters: Array<{ sourceId: string; name: string }>;
};

export type VersionSummary = { id: string; number: number; label: string };
export type SceneRevision = { id: string; sceneId: string; projectId: string; number: number; title: string; content: SceneBody };
export type SongRevision = { id: string; songId: string; projectId: string; number: number; title: string; description: string; singers: SongBody["singers"] };

export type VersionRepository = {
  capture(projectId: string, draft: { id: string; label: string; createdBy: string }): Promise<{ id: string; number: number }>;
  list(projectId: string): Promise<VersionSummary[]>;
  read(versionId: string): Promise<{ version: VersionSummary & { projectId: string }; head: Head } | null>;
  isSnapshotId(id: string): Promise<boolean>;
  sceneRevisions(sceneId: string): Promise<SceneRevision[]>;
  songRevisions(songId: string): Promise<SongRevision[]>;
  addSceneRevision(revision: SceneRevision): Promise<void>;
  addSongRevision(revision: SongRevision): Promise<void>;
  pathnameCited(pathname: string): Promise<boolean>;
};

export type VersionList = { canSnapshot: boolean; versions: VersionSummary[] };

export type VersionService = {
  snapshot(actor: Actor, projectId: string, input: { label?: string }): Promise<{ id: string; number: number } | null>;
  listVersions(actor: Actor, projectId: string): Promise<VersionList | null>;
  getVersion(actor: Actor, projectId: string, versionId: string): Promise<FrozenVersion | null>;
  listSceneRevisions(actor: Actor, projectId: string, sceneId: string): Promise<SceneRevision[] | null>;
  listSongRevisions(actor: Actor, projectId: string, songId: string): Promise<SongRevision[] | null>;
  recordScene(projectId: string, sceneId: string, before: SceneBody, after: SceneBody): Promise<void>;
  recordSong(projectId: string, songId: string, before: SongBody, after: SongBody): Promise<void>;
  assertMutable(id: string): Promise<void>;
};

const SNAPSHOT_ROLES = new Set<LabRole>(["owner", "project_manager"]);

function same(left: unknown, right: unknown) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function renderHead(version: VersionSummary & { projectId: string }, head: Head): FrozenVersion {
  const names = {
    characters: Object.fromEntries(head.characters.map((row) => [row.id, row.name])),
    ensembles: Object.fromEntries(head.ensembles.map((row) => [row.id, row.name])),
  };
  const characterName = new Map(head.characters.map((row) => [row.id, row.name]));
  const ensembleName = new Map(head.ensembles.map((row) => [row.id, row.name]));
  const acts = [...head.acts].sort((left, right) => left.position - right.position).map((act) => ({
    sourceId: act.id,
    title: act.title,
    scenes: head.scenes
      .filter((scene) => scene.actId === act.id)
      .sort((left, right) => left.position - right.position)
      .map((scene) => ({
        sourceId: scene.id,
        title: scene.title,
        lines: head.contents
          .filter((line) => line.sceneId === scene.id)
          .sort((left, right) => left.position - right.position)
          .map((line) => ({
            sourceId: line.id,
            kind: line.kind,
            body: line.body,
            rendered: interpolateScript(line.body, names),
          })),
      })),
  }));
  const songs = [...head.songs]
    .sort((left, right) => left.title.localeCompare(right.title))
    .map((song) => ({
      sourceId: song.id,
      title: song.title,
      description: song.description,
      singers: [
        ...head.songCharacters.flatMap((link) => (link.songId === song.id ? [characterName.get(link.characterId) ?? ""] : [])),
        ...head.songEnsembles.flatMap((link) => (link.songId === song.id ? [ensembleName.get(link.ensembleId) ?? ""] : [])),
      ].filter(Boolean),
    }));
  return {
    id: version.id,
    projectId: version.projectId,
    number: version.number,
    label: version.label,
    acts,
    songs,
    characters: head.characters.map((row) => ({ sourceId: row.id, name: row.name })),
  };
}

export function createVersionService(
  repository: VersionRepository,
  gate: ScriptGate,
  rolesForUser: (userId: string) => Promise<Array<{ projectId: string; role: LabRole }>>,
  sceneInProject: (projectId: string, sceneId: string) => Promise<boolean>,
  songInProject: (projectId: string, songId: string) => Promise<boolean>,
): VersionService {
  async function visible(actor: Actor, projectId: string) {
    return gate.open(actor, projectId);
  }

  async function canSnapshot(actor: Actor, projectId: string) {
    if (!actor.userId) return false;
    const roles = await rolesForUser(actor.userId);
    return roles.some((role) => role.projectId === projectId && SNAPSHOT_ROLES.has(role.role));
  }

  return {
    async snapshot(actor, projectId, input) {
      if (!(await visible(actor, projectId))) return null;
      if (!actor.userId || !(await canSnapshot(actor, projectId))) {
        throw new TenantScopeError("You cannot change this project");
      }
      const label = (input.label ?? "").trim();
      return repository.capture(projectId, { id: createId("ver"), label, createdBy: actor.userId });
    },
    async listVersions(actor, projectId) {
      if (!(await visible(actor, projectId))) return null;
      return { canSnapshot: await canSnapshot(actor, projectId), versions: await repository.list(projectId) };
    },
    async getVersion(actor, projectId, versionId) {
      if (!(await visible(actor, projectId))) return null;
      const stored = await repository.read(versionId);
      if (!stored || stored.version.projectId !== projectId) return null;
      return renderHead(stored.version, stored.head);
    },
    async listSceneRevisions(actor, projectId, sceneId) {
      if (!(await visible(actor, projectId))) return null;
      if (!(await sceneInProject(projectId, sceneId))) return null;
      return repository.sceneRevisions(sceneId);
    },
    async listSongRevisions(actor, projectId, songId) {
      if (!(await visible(actor, projectId))) return null;
      if (!(await songInProject(projectId, songId))) return null;
      return repository.songRevisions(songId);
    },
    async recordScene(projectId, sceneId, before, after) {
      if (same(before, after)) return;
      const existing = await repository.sceneRevisions(sceneId);
      if (existing.length === 0) {
        await repository.addSceneRevision({
          id: createId("srev"),
          sceneId,
          projectId,
          number: 1,
          title: before.title,
          content: before,
        });
        await repository.addSceneRevision({
          id: createId("srev"),
          sceneId,
          projectId,
          number: 2,
          title: after.title,
          content: after,
        });
        return;
      }
      const latest = existing[existing.length - 1];
      if (latest && same(latest.content, after)) return;
      await repository.addSceneRevision({
        id: createId("srev"),
        sceneId,
        projectId,
        number: (latest?.number ?? 0) + 1,
        title: after.title,
        content: after,
      });
    },
    async recordSong(projectId, songId, before, after) {
      if (same(before, after)) return;
      const existing = await repository.songRevisions(songId);
      if (existing.length === 0) {
        await repository.addSongRevision({
          id: createId("grev"),
          songId,
          projectId,
          number: 1,
          title: before.title,
          description: before.description,
          singers: before.singers,
        });
        await repository.addSongRevision({
          id: createId("grev"),
          songId,
          projectId,
          number: 2,
          title: after.title,
          description: after.description,
          singers: after.singers,
        });
        return;
      }
      const latest = existing[existing.length - 1];
      if (latest && latest.title === after.title && latest.description === after.description && same(latest.singers, after.singers)) {
        return;
      }
      await repository.addSongRevision({
        id: createId("grev"),
        songId,
        projectId,
        number: (latest?.number ?? 0) + 1,
        title: after.title,
        description: after.description,
        singers: after.singers,
      });
    },
    async assertMutable(id) {
      if (await repository.isSnapshotId(id)) {
        throw new ValidationError("A snapshot cannot be changed");
      }
    },
  };
}
