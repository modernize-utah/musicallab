import { randomBytes } from "node:crypto";
import type { LabRole } from "@/lib/lab-project";
import type { Actor } from "@/server/auth/actor";
import type { ScriptGate } from "@/server/script/access";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export const NOTE_TARGETS = ["act", "scene", "content", "character", "ensemble", "song"] as const;
export type NoteTarget = (typeof NOTE_TARGETS)[number];

export type LabNote = {
  id: string;
  projectId: string;
  targetType: NoteTarget;
  targetId: string;
  body: string;
  authorUserId: string;
};

export type NoteRepository = {
  list(projectId: string, target?: { targetType: NoteTarget; targetId: string }): Promise<LabNote[]>;
  find(id: string): Promise<LabNote | null>;
  targetProject(targetType: NoteTarget, targetId: string): Promise<string | null>;
  create(note: LabNote): Promise<void>;
  update(note: LabNote): Promise<void>;
  remove(id: string): Promise<void>;
  deleteForTarget(targetType: NoteTarget, targetId: string): Promise<void>;
};

export type NoteList = { canWrite: boolean; notes: LabNote[] };

export type NoteService = {
  listNotes(actor: Actor, projectId: string, target?: { targetType?: string; targetId?: string }): Promise<NoteList | null>;
  createNote(actor: Actor, projectId: string, input: { targetType?: string; targetId?: string; body?: string }): Promise<LabNote | null>;
  updateNote(actor: Actor, projectId: string, noteId: string, input: { body?: string }): Promise<LabNote | null>;
  deleteNote(actor: Actor, projectId: string, noteId: string): Promise<LabNote | null>;
};

const WRITERS = new Set<LabRole>(["owner", "project_manager", "collaborator"]);

function createId(prefix: string) {
  return `${prefix}_${randomBytes(12).toString("base64url")}`;
}

function targetOf(value: string | undefined): NoteTarget {
  if (!NOTE_TARGETS.includes(value as NoteTarget)) {
    throw new ValidationError("Choose a target");
  }
  return value as NoteTarget;
}

function bodyOf(value: string | undefined, current?: string) {
  const body = (value ?? current ?? "").trim();
  if (!body) {
    throw new ValidationError("Enter a note");
  }
  return body;
}

export function createNoteService(
  repository: NoteRepository,
  gate: ScriptGate,
  rolesForUser: (userId: string) => Promise<Array<{ projectId: string; role: LabRole }>>,
): NoteService {
  async function writer(actor: Actor, projectId: string) {
    const access = await gate.open(actor, projectId);
    if (!access) return null;
    if (!actor.userId) {
      throw new TenantScopeError("You cannot change this project");
    }
    const roles = (await rolesForUser(actor.userId)).filter((role) => role.projectId === projectId).map((role) => role.role);
    if (!roles.some((role) => WRITERS.has(role))) {
      throw new TenantScopeError("You cannot change this project");
    }
    return actor.userId;
  }

  return {
    async listNotes(actor, projectId, target) {
      const access = await gate.open(actor, projectId);
      if (!access) return null;
      const filter =
        target?.targetType || target?.targetId
          ? { targetType: targetOf(target.targetType), targetId: (target.targetId ?? "").trim() }
          : undefined;
      if (filter && !filter.targetId) {
        throw new ValidationError("Choose a target");
      }
      const userId = actor.userId;
      const roles = userId ? await rolesForUser(userId) : [];
      const canWrite = roles.some((role) => role.projectId === projectId && WRITERS.has(role.role));
      return { canWrite, notes: await repository.list(projectId, filter) };
    },
    async createNote(actor, projectId, input) {
      const userId = await writer(actor, projectId);
      if (!userId) return null;
      const targetType = targetOf(input.targetType);
      const targetId = (input.targetId ?? "").trim();
      if (!targetId) {
        throw new ValidationError("Choose a target");
      }
      const ownerProject = await repository.targetProject(targetType, targetId);
      if (ownerProject !== projectId) {
        throw new ValidationError("That target is not in this project");
      }
      const note: LabNote = {
        id: createId("note"),
        projectId,
        targetType,
        targetId,
        body: bodyOf(input.body),
        authorUserId: userId,
      };
      await repository.create(note);
      return note;
    },
    async updateNote(actor, projectId, noteId, input) {
      if (!(await writer(actor, projectId))) return null;
      const current = await repository.find(noteId);
      if (!current || current.projectId !== projectId) return null;
      const next = { ...current, body: bodyOf(input.body, current.body) };
      await repository.update(next);
      return next;
    },
    async deleteNote(actor, projectId, noteId) {
      if (!(await writer(actor, projectId))) return null;
      const current = await repository.find(noteId);
      if (!current || current.projectId !== projectId) return null;
      await repository.remove(noteId);
      return current;
    },
  };
}
