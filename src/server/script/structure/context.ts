import { assertSpeakerTokens, interpolateScript, type ScriptNames } from "@/lib/script-text";
import type { Actor } from "@/server/auth/actor";
import type { ScriptGate } from "@/server/script/access";
import type { SceneBody, VersionService } from "@/server/script/version-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";
import type { Content, ContentKind, NamedRef, Presence, Scene, ScriptRepository } from "@/server/script/structure/types";

export type Revisions = Pick<VersionService, "recordScene" | "assertMutable">;

export function titleOf(value: string | undefined, current?: string) {
  const title = (value ?? current ?? "").trim();
  if (!title) {
    throw new ValidationError("Enter a title");
  }
  return title;
}

export function kindOf(value: string | undefined, current?: ContentKind): ContentKind {
  const kind = value ?? current;
  if (kind !== "dialog" && kind !== "song") {
    throw new ValidationError("Choose dialog or song");
  }
  return kind;
}

export function namesOf(characters: NamedRef[], ensembles: NamedRef[]): ScriptNames {
  return {
    characters: Object.fromEntries(characters.map((row) => [row.id, row.name])),
    ensembles: Object.fromEntries(ensembles.map((row) => [row.id, row.name])),
  };
}

export function sameIds(left: string[], right: string[]) {
  if (left.length !== right.length) return false;
  const known = new Set(right);
  return left.every((id) => known.has(id));
}

export function byPosition<T extends { position: number }>(rows: T[]): T[] {
  return [...rows].sort((left, right) => left.position - right.position);
}

export function nextPosition(rows: Array<{ position: number }>) {
  return rows.reduce((max, row) => Math.max(max, row.position), -1) + 1;
}

export function renderLines(lines: Content[], names: ScriptNames) {
  return byPosition(lines).map((line) => ({ ...line, rendered: interpolateScript(line.body, names) }));
}

/** Access checks, validation, and revision recording shared by the act, scene, line, and render operations. */
export function scriptContext(repository: ScriptRepository, gate: ScriptGate, revisions?: Revisions) {
  async function writable(actor: Actor, projectId: string) {
    const access = await gate.open(actor, projectId);
    if (!access) return null;
    if (access !== "write") {
      throw new TenantScopeError("You cannot change this project");
    }
    return access;
  }

  function readable(actor: Actor, projectId: string) {
    return gate.open(actor, projectId);
  }

  async function sceneBody(projectId: string, scene: Scene): Promise<SceneBody> {
    const [lines, characters, ensembles, presence] = await Promise.all([
      repository.contents(scene.id),
      repository.characters(projectId),
      repository.ensembles(projectId),
      repository.presence(scene.id),
    ]);
    return {
      title: scene.title,
      presence,
      lines: renderLines(lines, namesOf(characters, ensembles)).map((line) => ({
        id: line.id,
        kind: line.kind,
        body: line.body,
        rendered: line.rendered,
        position: line.position,
        songId: line.songId,
      })),
    };
  }

  /** Runs a scene change and records a revision of the scene before and after it. */
  async function touchScene(projectId: string, scene: Scene, run: () => Promise<void>) {
    const before = revisions ? await sceneBody(projectId, scene) : null;
    await run();
    if (!revisions || !before) return;
    const current = await repository.scene(scene.id);
    if (current) await revisions.recordScene(projectId, scene.id, before, await sceneBody(projectId, current));
  }

  async function sceneInProject(projectId: string, sceneId: string) {
    const scene = await repository.scene(sceneId);
    if (!scene || scene.projectId !== projectId) return null;
    return scene;
  }

  async function checkBody(projectId: string, body: string) {
    const [characters, ensembles] = await Promise.all([repository.characters(projectId), repository.ensembles(projectId)]);
    try {
      assertSpeakerTokens(body, new Set(characters.map((row) => row.id)), new Set(ensembles.map((row) => row.id)));
    } catch (error) {
      throw new ValidationError(error instanceof Error ? error.message : "That speaker token is not recognized");
    }
  }

  async function checkedPresence(projectId: string, presence: Presence): Promise<Presence> {
    const [characters, ensembles, locations] = await Promise.all([
      repository.characters(projectId),
      repository.ensembles(projectId),
      repository.locations(projectId),
    ]);
    const check = (ids: string[], known: NamedRef[], noun: string) => {
      const allowed = new Set(known.map((row) => row.id));
      for (const id of ids) {
        if (!allowed.has(id)) throw new ValidationError(`That ${noun} is not in this project`);
      }
      return [...new Set(ids)];
    };
    return {
      characterIds: check(presence.characterIds, characters, "character"),
      ensembleIds: check(presence.ensembleIds, ensembles, "ensemble"),
      locationIds: check(presence.locationIds, locations, "location"),
    };
  }

  return { repository, revisions, writable, readable, touchScene, sceneInProject, checkBody, checkedPresence };
}

export type ScriptContext = ReturnType<typeof scriptContext>;
