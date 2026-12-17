import type { Actor } from "@/server/auth/actor";
import type { ScriptGate } from "@/server/script/access";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";
import { createId } from "@/server/ids";

export type NamedRow = {
  id: string;
  projectId: string;
  name: string;
  description: string;
};

export type NamedRepository = {
  list(projectId: string): Promise<NamedRow[]>;
  find(id: string): Promise<NamedRow | null>;
  create(row: NamedRow): Promise<void>;
  update(row: NamedRow): Promise<void>;
  remove(id: string): Promise<void>;
};

export type CompanyRepository = {
  characters: NamedRepository;
  ensembles: NamedRepository;
  locations: NamedRepository;
};

export type CompanyService = {
  listCharacters(actor: Actor, projectId: string): Promise<NamedRow[] | null>;
  createCharacter(actor: Actor, projectId: string, input: { name?: string; description?: string }): Promise<NamedRow | null>;
  updateCharacter(actor: Actor, projectId: string, id: string, input: { name?: string; description?: string }): Promise<NamedRow | null>;
  deleteCharacter(actor: Actor, projectId: string, id: string): Promise<NamedRow | null>;
  listEnsembles(actor: Actor, projectId: string): Promise<NamedRow[] | null>;
  createEnsemble(actor: Actor, projectId: string, input: { name?: string; description?: string }): Promise<NamedRow | null>;
  updateEnsemble(actor: Actor, projectId: string, id: string, input: { name?: string; description?: string }): Promise<NamedRow | null>;
  deleteEnsemble(actor: Actor, projectId: string, id: string): Promise<NamedRow | null>;
  listLocations(actor: Actor, projectId: string): Promise<NamedRow[] | null>;
  createLocation(actor: Actor, projectId: string, input: { name?: string; description?: string }): Promise<NamedRow | null>;
  updateLocation(actor: Actor, projectId: string, id: string, input: { name?: string; description?: string }): Promise<NamedRow | null>;
  deleteLocation(actor: Actor, projectId: string, id: string): Promise<NamedRow | null>;
};

function nameKey(name: string) {
  return name.trim().toLowerCase();
}

async function writable(gate: ScriptGate, actor: Actor, projectId: string) {
  const access = await gate.open(actor, projectId);
  if (!access) {
    return null;
  }
  if (access !== "write") {
    throw new TenantScopeError("You cannot change this project");
  }
  return access;
}

function bind(
  prefix: string,
  noun: string,
  repository: NamedRepository,
  gate: ScriptGate,
  scenes: (id: string) => Promise<string[]>,
  clearNotes?: (id: string) => Promise<void>,
) {
  return {
    async list(actor: Actor, projectId: string) {
      const access = await gate.open(actor, projectId);
      if (!access) {
        return null;
      }
      const rows = await repository.list(projectId);
      return rows.sort((left, right) => left.name.localeCompare(right.name));
    },
    async create(actor: Actor, projectId: string, input: { name?: string; description?: string }) {
      if (!(await writable(gate, actor, projectId))) {
        return null;
      }
      const name = (input.name ?? "").trim();
      if (!nameKey(name)) {
        throw new ValidationError("Enter a name");
      }
      const rows = await repository.list(projectId);
      if (rows.some((row) => nameKey(row.name) === nameKey(name))) {
        throw new ValidationError("That name is already used");
      }
      const row: NamedRow = { id: createId(prefix), projectId, name, description: input.description ?? "" };
      await repository.create(row);
      return row;
    },
    async update(actor: Actor, projectId: string, id: string, input: { name?: string; description?: string }) {
      if (!(await writable(gate, actor, projectId))) {
        return null;
      }
      const current = await repository.find(id);
      if (!current || current.projectId !== projectId) {
        return null;
      }
      const name = (input.name ?? current.name).trim();
      if (!nameKey(name)) {
        throw new ValidationError("Enter a name");
      }
      const rows = await repository.list(projectId);
      if (rows.some((row) => row.id !== id && nameKey(row.name) === nameKey(name))) {
        throw new ValidationError("That name is already used");
      }
      const next = { ...current, name, description: input.description ?? current.description };
      await repository.update(next);
      return next;
    },
    async remove(actor: Actor, projectId: string, id: string) {
      if (!(await writable(gate, actor, projectId))) {
        return null;
      }
      const current = await repository.find(id);
      if (!current || current.projectId !== projectId) {
        return null;
      }
      const titles = await scenes(id);
      if (titles.length > 0) {
        throw new ValidationError(`This ${noun} is still used in ${titles.join(", ")}`);
      }
      await clearNotes?.(id);
      await repository.remove(id);
      return current;
    },
  };
}

/** Anything that can cite a character or ensemble from a scene, such as scene lines or songs. */
export type SceneCitations = {
  scenesCitingCharacter(id: string): Promise<string[]>;
  scenesCitingEnsemble(id: string): Promise<string[]>;
};

export function createCompanyService(
  repository: CompanyRepository,
  gate: ScriptGate,
  deps?: {
    citations?: SceneCitations[];
    clearNotes?: (kind: "character" | "ensemble", id: string) => Promise<void>;
  },
): CompanyService {
  const none = async () => [];
  const sources = deps?.citations ?? [];
  const citing = (pick: (source: SceneCitations, id: string) => Promise<string[]>) => async (id: string) =>
    [...new Set((await Promise.all(sources.map((source) => pick(source, id)))).flat())];
  const characterScenes = citing((source, id) => source.scenesCitingCharacter(id));
  const ensembleScenes = citing((source, id) => source.scenesCitingEnsemble(id));
  const characters = bind("char", "character", repository.characters, gate, characterScenes, (id) => deps?.clearNotes?.("character", id) ?? Promise.resolve());
  const ensembles = bind("ens", "ensemble", repository.ensembles, gate, ensembleScenes, (id) => deps?.clearNotes?.("ensemble", id) ?? Promise.resolve());
  const locations = bind("loc", "location", repository.locations, gate, none);
  return {
    listCharacters: characters.list,
    createCharacter: characters.create,
    updateCharacter: characters.update,
    deleteCharacter: characters.remove,
    listEnsembles: ensembles.list,
    createEnsemble: ensembles.create,
    updateEnsemble: ensembles.update,
    deleteEnsemble: ensembles.remove,
    listLocations: locations.list,
    createLocation: locations.create,
    updateLocation: locations.update,
    deleteLocation: locations.remove,
  };
}
