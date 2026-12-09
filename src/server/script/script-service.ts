import { randomBytes } from "node:crypto";
import { assertSpeakerTokens, interpolateScript, type ScriptNames } from "@/lib/script-text";
import type { Actor } from "@/server/auth/actor";
import type { ScriptGate } from "@/server/script/access";
import type { SceneBody, VersionService } from "@/server/script/version-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export type ContentKind = "dialog" | "song";

export type Act = { id: string; projectId: string; title: string; position: number };
export type Scene = { id: string; projectId: string; actId: string; title: string; position: number };
export type Content = {
  id: string;
  projectId: string;
  sceneId: string;
  kind: ContentKind;
  body: string;
  position: number;
  songId: string | null;
};
export type NamedRef = { id: string; name: string };
export type Presence = { characterIds: string[]; ensembleIds: string[]; locationIds: string[] };

export type ScriptRepository = {
  acts(projectId: string): Promise<Act[]>;
  act(id: string): Promise<Act | null>;
  createAct(act: Act): Promise<void>;
  updateAct(act: Act): Promise<void>;
  deleteAct(id: string): Promise<void>;
  reorderActs(projectId: string, ids: string[]): Promise<void>;
  scenes(actId: string): Promise<Scene[]>;
  scene(id: string): Promise<Scene | null>;
  createScene(scene: Scene): Promise<void>;
  updateScene(scene: Scene): Promise<void>;
  deleteScene(id: string): Promise<void>;
  contents(sceneId: string): Promise<Content[]>;
  content(id: string): Promise<Content | null>;
  createContent(content: Content): Promise<void>;
  updateContent(content: Content): Promise<void>;
  deleteContent(id: string): Promise<void>;
  reorderContents(sceneId: string, ids: string[]): Promise<void>;
  characters(projectId: string): Promise<NamedRef[]>;
  ensembles(projectId: string): Promise<NamedRef[]>;
  locations(projectId: string): Promise<NamedRef[]>;
  presence(sceneId: string): Promise<Presence>;
  replacePresence(sceneId: string, projectId: string, presence: Presence): Promise<void>;
  scenesCitingCharacter(characterId: string): Promise<string[]>;
  scenesCitingEnsemble(ensembleId: string): Promise<string[]>;
};

export type RenderedLine = Content & { rendered: string };

export type ScriptTree = {
  canWrite: boolean;
  characters: NamedRef[];
  ensembles: NamedRef[];
  locations: NamedRef[];
  acts: Array<Act & { scenes: Array<Scene & { presence: Presence; lines: RenderedLine[] }> }>;
};

export type ScriptService = {
  listActs(actor: Actor, projectId: string): Promise<Act[] | null>;
  createAct(actor: Actor, projectId: string, input: { title?: string }): Promise<Act | null>;
  updateAct(actor: Actor, projectId: string, actId: string, input: { title?: string }): Promise<Act | null>;
  deleteAct(actor: Actor, projectId: string, actId: string): Promise<Act | null>;
  reorderActs(actor: Actor, projectId: string, ids: string[]): Promise<Act[] | null>;
  listScenes(actor: Actor, projectId: string, actId: string): Promise<Scene[] | null>;
  createScene(actor: Actor, projectId: string, actId: string, input: { title?: string }): Promise<Scene | null>;
  updateScene(actor: Actor, projectId: string, sceneId: string, input: { title?: string }): Promise<Scene | null>;
  deleteScene(actor: Actor, projectId: string, sceneId: string): Promise<Scene | null>;
  setSceneCharacters(actor: Actor, projectId: string, sceneId: string, characterIds: string[]): Promise<Presence | null>;
  setSceneEnsembles(actor: Actor, projectId: string, sceneId: string, ensembleIds: string[]): Promise<Presence | null>;
  setSceneLocations(actor: Actor, projectId: string, sceneId: string, locationIds: string[]): Promise<Presence | null>;
  setPresence(actor: Actor, projectId: string, sceneId: string, presence: Presence): Promise<Presence | null>;
  listContents(actor: Actor, projectId: string, sceneId: string): Promise<Content[] | null>;
  createContent(actor: Actor, projectId: string, sceneId: string, input: { kind?: string; body?: string; position?: number }): Promise<Content | null>;
  updateContent(actor: Actor, projectId: string, contentId: string, input: { kind?: string; body?: string; position?: number }): Promise<Content | null>;
  deleteContent(actor: Actor, projectId: string, contentId: string): Promise<Content | null>;
  reorderContents(actor: Actor, projectId: string, sceneId: string, ids: string[]): Promise<Content[] | null>;
  renderScene(actor: Actor, projectId: string, sceneId: string): Promise<{ scene: Scene; lines: RenderedLine[] } | null>;
  tree(actor: Actor, projectId: string): Promise<ScriptTree | null>;
};

function createId(prefix: string) {
  return `${prefix}_${randomBytes(12).toString("base64url")}`;
}

function titleOf(value: string | undefined, current?: string) {
  const title = (value ?? current ?? "").trim();
  if (!title) {
    throw new ValidationError("Enter a title");
  }
  return title;
}

function kindOf(value: string | undefined, current?: ContentKind): ContentKind {
  const kind = value ?? current;
  if (kind !== "dialog" && kind !== "song") {
    throw new ValidationError("Choose dialog or song");
  }
  return kind;
}

function namesOf(characters: NamedRef[], ensembles: NamedRef[]): ScriptNames {
  return {
    characters: Object.fromEntries(characters.map((row) => [row.id, row.name])),
    ensembles: Object.fromEntries(ensembles.map((row) => [row.id, row.name])),
  };
}

function sameIds(left: string[], right: string[]) {
  if (left.length !== right.length) return false;
  const known = new Set(right);
  return left.every((id) => known.has(id));
}

export function createScriptService(
  repository: ScriptRepository,
  gate: ScriptGate,
  revisions?: Pick<VersionService, "recordScene" | "assertMutable">,
): ScriptService {
  async function writable(actor: Actor, projectId: string) {
    const access = await gate.open(actor, projectId);
    if (!access) return null;
    if (access !== "write") {
      throw new TenantScopeError("You cannot change this project");
    }
    return access;
  }

  async function readable(actor: Actor, projectId: string) {
    return gate.open(actor, projectId);
  }

  async function sceneBody(projectId: string, scene: Scene): Promise<SceneBody> {
    const [lines, characters, ensembles, presence] = await Promise.all([
      repository.contents(scene.id),
      repository.characters(projectId),
      repository.ensembles(projectId),
      repository.presence(scene.id),
    ]);
    const names = namesOf(characters, ensembles);
    return {
      title: scene.title,
      presence,
      lines: [...lines]
        .sort((left, right) => left.position - right.position)
        .map((line) => ({
          id: line.id,
          kind: line.kind,
          body: line.body,
          rendered: interpolateScript(line.body, names),
          position: line.position,
          songId: line.songId,
        })),
    };
  }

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

  function checkBody(body: string, characters: NamedRef[], ensembles: NamedRef[]) {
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
    const known = {
      characterIds: new Set(characters.map((row) => row.id)),
      ensembleIds: new Set(ensembles.map((row) => row.id)),
      locationIds: new Set(locations.map((row) => row.id)),
    };
    for (const id of presence.characterIds) {
      if (!known.characterIds.has(id)) throw new ValidationError("That character is not in this project");
    }
    for (const id of presence.ensembleIds) {
      if (!known.ensembleIds.has(id)) throw new ValidationError("That ensemble is not in this project");
    }
    for (const id of presence.locationIds) {
      if (!known.locationIds.has(id)) throw new ValidationError("That location is not in this project");
    }
    return {
      characterIds: [...new Set(presence.characterIds)],
      ensembleIds: [...new Set(presence.ensembleIds)],
      locationIds: [...new Set(presence.locationIds)],
    };
  }

  return {
    async listActs(actor, projectId) {
      if (!(await readable(actor, projectId))) return null;
      return (await repository.acts(projectId)).sort((left, right) => left.position - right.position);
    },
    async createAct(actor, projectId, input) {
      if (!(await writable(actor, projectId))) return null;
      const acts = await repository.acts(projectId);
      const act: Act = {
        id: createId("act"),
        projectId,
        title: titleOf(input.title),
        position: acts.reduce((max, row) => Math.max(max, row.position), -1) + 1,
      };
      await repository.createAct(act);
      return act;
    },
    async updateAct(actor, projectId, actId, input) {
      if (!(await writable(actor, projectId))) return null;
      const current = await repository.act(actId);
      if (!current || current.projectId !== projectId) return null;
      const next = { ...current, title: titleOf(input.title, current.title) };
      await repository.updateAct(next);
      return next;
    },
    async deleteAct(actor, projectId, actId) {
      if (!(await writable(actor, projectId))) return null;
      const current = await repository.act(actId);
      if (!current || current.projectId !== projectId) return null;
      if ((await repository.scenes(actId)).length > 0) {
        throw new ValidationError("Remove the scenes before deleting this act");
      }
      await repository.deleteAct(actId);
      return current;
    },
    async reorderActs(actor, projectId, ids) {
      if (!(await writable(actor, projectId))) return null;
      const acts = await repository.acts(projectId);
      if (!sameIds(ids, acts.map((act) => act.id))) {
        throw new ValidationError("Reorder must include every act");
      }
      await repository.reorderActs(projectId, ids);
      return ids.map((id, position) => ({ ...acts.find((act) => act.id === id)!, position }));
    },
    async listScenes(actor, projectId, actId) {
      if (!(await readable(actor, projectId))) return null;
      const act = await repository.act(actId);
      if (!act || act.projectId !== projectId) return null;
      return (await repository.scenes(actId)).sort((left, right) => left.position - right.position);
    },
    async createScene(actor, projectId, actId, input) {
      if (!(await writable(actor, projectId))) return null;
      const act = await repository.act(actId);
      if (!act || act.projectId !== projectId) {
        throw new ValidationError("That act is not in this project");
      }
      const scenes = await repository.scenes(actId);
      const scene: Scene = {
        id: createId("scene"),
        projectId,
        actId,
        title: titleOf(input.title),
        position: scenes.reduce((max, row) => Math.max(max, row.position), -1) + 1,
      };
      await repository.createScene(scene);
      return scene;
    },
    async updateScene(actor, projectId, sceneId, input) {
      if (!(await writable(actor, projectId))) return null;
      const current = await sceneInProject(projectId, sceneId);
      if (!current) {
        await revisions?.assertMutable(sceneId);
        return null;
      }
      const next = { ...current, title: titleOf(input.title, current.title) };
      await touchScene(projectId, current, () => repository.updateScene(next));
      return next;
    },
    async deleteScene(actor, projectId, sceneId) {
      if (!(await writable(actor, projectId))) return null;
      const current = await sceneInProject(projectId, sceneId);
      if (!current) return null;
      if ((await repository.contents(sceneId)).length > 0) {
        throw new ValidationError("Remove the lines before deleting this scene");
      }
      await repository.deleteScene(sceneId);
      return current;
    },
    async setSceneCharacters(actor, projectId, sceneId, characterIds) {
      if (!(await writable(actor, projectId))) return null;
      const scene = await sceneInProject(projectId, sceneId);
      if (!scene) return null;
      const current = await repository.presence(sceneId);
      const next = await checkedPresence(projectId, { ...current, characterIds });
      await touchScene(projectId, scene, () => repository.replacePresence(sceneId, projectId, next));
      return next;
    },
    async setSceneEnsembles(actor, projectId, sceneId, ensembleIds) {
      if (!(await writable(actor, projectId))) return null;
      const scene = await sceneInProject(projectId, sceneId);
      if (!scene) return null;
      const current = await repository.presence(sceneId);
      const next = await checkedPresence(projectId, { ...current, ensembleIds });
      await touchScene(projectId, scene, () => repository.replacePresence(sceneId, projectId, next));
      return next;
    },
    async setSceneLocations(actor, projectId, sceneId, locationIds) {
      if (!(await writable(actor, projectId))) return null;
      const scene = await sceneInProject(projectId, sceneId);
      if (!scene) return null;
      const current = await repository.presence(sceneId);
      const next = await checkedPresence(projectId, { ...current, locationIds });
      await touchScene(projectId, scene, () => repository.replacePresence(sceneId, projectId, next));
      return next;
    },
    async setPresence(actor, projectId, sceneId, presence) {
      if (!(await writable(actor, projectId))) return null;
      const scene = await sceneInProject(projectId, sceneId);
      if (!scene) return null;
      const next = await checkedPresence(projectId, presence);
      await touchScene(projectId, scene, () => repository.replacePresence(sceneId, projectId, next));
      return next;
    },
    async listContents(actor, projectId, sceneId) {
      if (!(await readable(actor, projectId))) return null;
      if (!(await sceneInProject(projectId, sceneId))) return null;
      return (await repository.contents(sceneId)).sort((left, right) => left.position - right.position);
    },
    async createContent(actor, projectId, sceneId, input) {
      if (!(await writable(actor, projectId))) return null;
      if (!(await sceneInProject(projectId, sceneId))) return null;
      const [characters, ensembles] = await Promise.all([repository.characters(projectId), repository.ensembles(projectId)]);
      const body = input.body ?? "";
      checkBody(body, characters, ensembles);
      const lines = await repository.contents(sceneId);
      const content: Content = {
        id: createId("content"),
        projectId,
        sceneId,
        kind: kindOf(input.kind),
        body,
        position: typeof input.position === "number" ? input.position : lines.reduce((max, row) => Math.max(max, row.position), -1) + 1,
        songId: null,
      };
      const scene = await repository.scene(sceneId);
      if (!scene) return null;
      await touchScene(projectId, scene, () => repository.createContent(content));
      return content;
    },
    async updateContent(actor, projectId, contentId, input) {
      if (!(await writable(actor, projectId))) return null;
      const current = await repository.content(contentId);
      if (!current || current.projectId !== projectId) {
        await revisions?.assertMutable(contentId);
        return null;
      }
      const [characters, ensembles] = await Promise.all([repository.characters(projectId), repository.ensembles(projectId)]);
      const body = input.body ?? current.body;
      checkBody(body, characters, ensembles);
      const next = { ...current, kind: kindOf(input.kind, current.kind), body, position: input.position ?? current.position };
      const scene = await repository.scene(current.sceneId);
      if (!scene) return null;
      await touchScene(projectId, scene, () => repository.updateContent(next));
      return next;
    },
    async deleteContent(actor, projectId, contentId) {
      if (!(await writable(actor, projectId))) return null;
      const current = await repository.content(contentId);
      if (!current || current.projectId !== projectId) return null;
      const scene = await repository.scene(current.sceneId);
      if (!scene) return null;
      await touchScene(projectId, scene, () => repository.deleteContent(contentId));
      return current;
    },
    async reorderContents(actor, projectId, sceneId, ids) {
      if (!(await writable(actor, projectId))) return null;
      const scene = await sceneInProject(projectId, sceneId);
      if (!scene) return null;
      const lines = await repository.contents(sceneId);
      if (!sameIds(ids, lines.map((line) => line.id))) {
        throw new ValidationError("Reorder must include every line");
      }
      await touchScene(projectId, scene, () => repository.reorderContents(sceneId, ids));
      return ids.map((id, position) => ({ ...lines.find((line) => line.id === id)!, position }));
    },
    async renderScene(actor, projectId, sceneId) {
      if (!(await readable(actor, projectId))) return null;
      const scene = await sceneInProject(projectId, sceneId);
      if (!scene) return null;
      const [lines, characters, ensembles] = await Promise.all([
        repository.contents(sceneId),
        repository.characters(projectId),
        repository.ensembles(projectId),
      ]);
      const names = namesOf(characters, ensembles);
      return {
        scene,
        lines: lines
          .sort((left, right) => left.position - right.position)
          .map((line) => ({ ...line, rendered: interpolateScript(line.body, names) })),
      };
    },
    async tree(actor, projectId) {
      const access = await readable(actor, projectId);
      if (!access) return null;
      const [acts, characters, ensembles, locations] = await Promise.all([
        repository.acts(projectId),
        repository.characters(projectId),
        repository.ensembles(projectId),
        repository.locations(projectId),
      ]);
      const names = namesOf(characters, ensembles);
      const ordered = [...acts].sort((left, right) => left.position - right.position);
      return {
        canWrite: access === "write",
        characters,
        ensembles,
        locations,
        acts: await Promise.all(
          ordered.map(async (act) => {
            const scenes = (await repository.scenes(act.id)).sort((left, right) => left.position - right.position);
            return {
              ...act,
              scenes: await Promise.all(
                scenes.map(async (scene) => {
                  const lines = (await repository.contents(scene.id)).sort((left, right) => left.position - right.position);
                  return {
                    ...scene,
                    presence: await repository.presence(scene.id),
                    lines: lines.map((line) => ({ ...line, rendered: interpolateScript(line.body, names) })),
                  };
                }),
              ),
            };
          }),
        ),
      };
    },
  };
}
