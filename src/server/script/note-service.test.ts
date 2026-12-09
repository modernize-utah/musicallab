import type { Actor } from "@/server/auth/actor";
import type { LabRole } from "@/lib/lab-project";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createScriptGate } from "@/server/script/access";
import { createNoteService, type LabNote, type NoteRepository } from "@/server/script/note-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

const owner: Actor = { method: "session", userId: "user_owner", tenantId: PLATFORM_TENANT_ID, email: "owner@example.com" };
const commenter: Actor = { method: "session", userId: "user_note", tenantId: PLATFORM_TENANT_ID, email: "note@example.com" };
const producer: Actor = { method: "api-key", userId: null, tenantId: "tenant_school", email: null };

function service() {
  const notes: LabNote[] = [];
  const targets = new Map<string, string>([
    ["character:char_ada", "proj_a"],
    ["character:char_other", "proj_b"],
    ["scene:scene_open", "proj_a"],
  ]);
  const repository: NoteRepository = {
    async list(projectId, target) {
      return notes.filter((note) => note.projectId === projectId && (!target || (note.targetType === target.targetType && note.targetId === target.targetId)));
    },
    async find(id) {
      return notes.find((note) => note.id === id) ?? null;
    },
    async targetProject(targetType, targetId) {
      return targets.get(`${targetType}:${targetId}`) ?? null;
    },
    async create(note) {
      notes.push(note);
    },
    async update(note) {
      const index = notes.findIndex((row) => row.id === note.id);
      if (index >= 0) notes[index] = note;
    },
    async remove(id) {
      const index = notes.findIndex((note) => note.id === id);
      if (index >= 0) notes.splice(index, 1);
    },
    async deleteForTarget(targetType, targetId) {
      for (let index = notes.length - 1; index >= 0; index -= 1) {
        if (notes[index]?.targetType === targetType && notes[index]?.targetId === targetId) notes.splice(index, 1);
      }
    },
  };
  const roles = new Map<string, Array<{ projectId: string; role: LabRole }>>([
    ["user_owner", [{ projectId: "proj_a", role: "owner" }]],
    ["user_note", [{ projectId: "proj_a", role: "commenter" }]],
  ]);
  const gate = createScriptGate(
    {
      async project(id) {
        return id === "proj_a" || id === "proj_b" ? { id } : null;
      },
      async rolesForUser(userId) {
        return roles.get(userId) ?? [];
      },
    },
    async () => {
      throw new TenantScopeError("staff required");
    },
  );
  return { notes: createNoteService(repository, gate, async (userId) => roles.get(userId) ?? []), rows: notes };
}

describe("production notes", () => {
  it("rejects an empty note and a target from another project", async () => {
    const { notes, rows } = service();
    await expect(notes.createNote(owner, "proj_a", { targetType: "scene", targetId: "scene_open", body: "  " })).rejects.toThrow(/Enter a note/);
    await expect(notes.createNote(owner, "proj_a", { targetType: "character", targetId: "char_other", body: "Watch the door" })).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(rows).toEqual([]);
  });

  it("lets a commenter read and refuses their note", async () => {
    const { notes } = service();
    const created = await notes.createNote(owner, "proj_a", { targetType: "scene", targetId: "scene_open", body: "Keep the lights low" });
    expect(created?.id.startsWith("note_")).toBe(true);
    const listed = await notes.listNotes(commenter, "proj_a", { targetType: "scene", targetId: "scene_open" });
    expect(listed).toEqual({ canWrite: false, notes: [expect.objectContaining({ body: "Keep the lights low" })] });
    await expect(notes.createNote(commenter, "proj_a", { targetType: "scene", targetId: "scene_open", body: "No" })).rejects.toBeInstanceOf(
      TenantScopeError,
    );
  });

  it("returns nothing to a producer", async () => {
    const { notes } = service();
    expect(await notes.listNotes(producer, "proj_a")).toBeNull();
  });
});
