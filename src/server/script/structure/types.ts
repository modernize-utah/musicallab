import type { Actor } from "@/server/auth/actor";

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

type LineInput = { kind?: string; body?: string; position?: number };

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
  createContent(actor: Actor, projectId: string, sceneId: string, input: LineInput): Promise<Content | null>;
  updateContent(actor: Actor, projectId: string, contentId: string, input: LineInput): Promise<Content | null>;
  deleteContent(actor: Actor, projectId: string, contentId: string): Promise<Content | null>;
  reorderContents(actor: Actor, projectId: string, sceneId: string, ids: string[]): Promise<Content[] | null>;
  renderScene(actor: Actor, projectId: string, sceneId: string): Promise<{ scene: Scene; lines: RenderedLine[] } | null>;
  tree(actor: Actor, projectId: string): Promise<ScriptTree | null>;
};
