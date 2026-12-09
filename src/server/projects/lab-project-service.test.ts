import { createHash } from "node:crypto";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";
import type { Actor } from "@/server/auth/actor";
import {
  createLabProjectService,
  type LabPitch,
  type LabProjectRepository,
  type Person,
  type StoredInvite,
  type StoredProject,
  type StoredRole,
} from "./lab-project-service";

const staff: Actor = { method: "session", userId: "user_staff", tenantId: PLATFORM_TENANT_ID, email: "staff@example.com" };
const member: Actor = { method: "session", userId: "user_author", tenantId: PLATFORM_TENANT_ID, email: "author@example.com" };
const producer: Actor = { method: "api-key", userId: null, tenantId: "tenant_school", email: null };
const collaborator: Actor = { method: "session", userId: "user_collab", tenantId: PLATFORM_TENANT_ID, email: "collab@example.com" };

function memory(options?: { eligible?: boolean; staffIds?: string[] }) {
  const pitches = new Map<string, LabPitch>();
  const projects: StoredProject[] = [];
  const roles: StoredRole[] = [];
  const invites: StoredInvite[] = [];
  const people = new Map<string, Person>([
    ["user_author", { userId: "user_author", name: "Author", email: "author@example.com" }],
    ["user_staff", { userId: "user_staff", name: "Staff", email: "staff@example.com" }],
    ["user_other", { userId: "user_other", name: "Other", email: "other@example.com" }],
    ["user_collab", { userId: "user_collab", name: "Collab", email: "collab@example.com" }],
  ]);
  const staffIds = new Set(options?.staffIds ?? ["user_staff", "user_other"]);
  const legacyProjects: string[] = [];
  const writes: string[] = [];
  pitches.set("pitch_ready", {
    id: "pitch_ready",
    title: "Harbor",
    slug: "harbor",
    ownerUserId: "user_author",
    status: "published",
  });
  const repository: LabProjectRepository = {
    async pitch(id) {
      return pitches.get(id) ?? null;
    },
    async pitchBySlug(slug) {
      return [...pitches.values()].find((pitch) => pitch.slug === slug) ?? null;
    },
    async isStaff(userId) {
      return staffIds.has(userId);
    },
    async staffUsers() {
      return [...staffIds].map((userId) => people.get(userId) ?? { userId, name: userId, email: "" });
    },
    async projectByPitch(pitchId) {
      return projects.find((project) => project.pitchId === pitchId) ?? null;
    },
    async project(id) {
      return projects.find((project) => project.id === id) ?? null;
    },
    async projects() {
      return projects;
    },
    async roles(projectId) {
      return roles.filter((role) => role.projectId === projectId);
    },
    async rolesForUser(userId) {
      return roles.filter((role) => role.userId === userId);
    },
    async people(userIds) {
      return userIds.flatMap((userId) => {
        const person = people.get(userId);
        return person ? [person] : [];
      });
    },
    async createProject(project, nextRoles) {
      writes.push("project");
      projects.push(project);
      roles.push(...nextRoles);
    },
    async createInvite(invite) {
      writes.push("invite");
      invites.push(invite);
    },
    async inviteByHash(hash) {
      return invites.find((invite) => invite.tokenHash === hash) ?? null;
    },
    async acceptInvite(inviteId, role) {
      const invite = invites.find((item) => item.id === inviteId);
      if (invite) {
        invite.acceptedAt = new Date().toISOString();
      }
      if (!roles.some((item) => item.projectId === role.projectId && item.userId === role.userId && item.role === role.role)) {
        roles.push(role);
      }
    },
    async replaceManager(projectId, role) {
      const kept = roles.filter((item) => !(item.projectId === projectId && item.role === "project_manager"));
      roles.splice(0, roles.length, ...kept, role);
    },
  };
  const service = createLabProjectService(repository, {
    requireStaff: async (actor) => {
      if (actor.userId !== "user_staff" && actor.method !== "api-key") {
        throw new TenantScopeError("staff required");
      }
      if (actor.method === "api-key" && actor.tenantId !== PLATFORM_TENANT_ID) {
        throw new TenantScopeError("staff required");
      }
    },
    isEligible: async () => options?.eligible ?? true,
    send: async () => undefined,
    appUrl: "https://musicallab.org",
  });
  return { service, projects, roles, invites, writes, legacyProjects, people };
}

describe("lab project sponsorship", () => {
  it("creates one project with the author as owner and a staff project manager", async () => {
    const { service, projects, roles, writes, legacyProjects } = memory();
    const project = await service.sponsor(staff, "pitch_ready", "user_staff");
    expect(project.workflowPhase).toBe("planning");
    expect(project.catalogStatus).toBe("in_development");
    expect(project.publicAvailable).toBe(false);
    expect(project.slug).toBe("harbor");
    expect(project.id.startsWith("lab_")).toBe(true);
    expect(roles.filter((role) => role.role === "owner").map((role) => role.userId)).toEqual(["user_author"]);
    expect(roles.filter((role) => role.role === "project_manager").map((role) => role.userId)).toEqual(["user_staff"]);
    expect(writes).toEqual(["project"]);
    expect(projects).toHaveLength(1);
    expect(legacyProjects).toEqual([]);
  });

  it("returns the same project on a second sponsor and keeps the original manager", async () => {
    const { service, projects, roles } = memory();
    const first = await service.sponsor(staff, "pitch_ready", "user_staff");
    const second = await service.sponsor(staff, "pitch_ready", "user_other");
    expect(second.id).toBe(first.id);
    expect(projects).toHaveLength(1);
    expect(roles.filter((role) => role.role === "project_manager").map((role) => role.userId)).toEqual(["user_staff"]);
  });

  it("writes nothing when the pitch is not eligible", async () => {
    const { service, writes, projects } = memory({ eligible: false });
    await expect(service.sponsor(staff, "pitch_ready", "user_staff")).rejects.toBeInstanceOf(ValidationError);
    expect(writes).toEqual([]);
    expect(projects).toEqual([]);
  });

  it("refuses a project manager who is not platform staff", async () => {
    const { service, writes } = memory();
    await expect(service.sponsor(staff, "pitch_ready", "user_author")).rejects.toThrow(/platform staff/);
    expect(writes).toEqual([]);
  });

  it("lets staff replace the manager without removing the owner", async () => {
    const { service, roles } = memory();
    const project = await service.sponsor(staff, "pitch_ready", "user_staff");
    await service.replaceProjectManager(staff, project.id, "user_other");
    expect(roles.filter((role) => role.role === "owner")).toHaveLength(1);
    expect(roles.filter((role) => role.role === "project_manager").map((role) => role.userId)).toEqual(["user_other"]);
  });

  it("keeps both roles when the owner is also the project manager", async () => {
    const { service, roles } = memory({ staffIds: ["user_author", "user_staff"] });
    const project = await service.sponsor(staff, "pitch_ready", "user_author");
    expect(roles.filter((role) => role.userId === "user_author").map((role) => role.role).sort()).toEqual([
      "owner",
      "project_manager",
    ]);
    await service.replaceProjectManager(staff, project.id, "user_staff");
    expect(roles.some((role) => role.userId === "user_author" && role.role === "owner")).toBe(true);
    expect(roles.some((role) => role.userId === "user_author" && role.role === "project_manager")).toBe(false);
  });

  it("hides a project from a member with no role", async () => {
    const { service } = memory();
    const project = await service.sponsor(staff, "pitch_ready", "user_staff");
    expect(await service.get(member, project.id)).not.toBeNull();
    expect(await service.get(collaborator, project.id)).toBeNull();
    expect(await service.list(collaborator)).toEqual([]);
  });

  it("returns nothing to a producer credential", async () => {
    const { service } = memory();
    const project = await service.sponsor(staff, "pitch_ready", "user_staff");
    expect(await service.list(producer)).toEqual([]);
    expect(await service.get(producer, project.id)).toBeNull();
    await expect(service.sponsor(producer, "pitch_ready", "user_staff")).rejects.toBeInstanceOf(TenantScopeError);
  });

  it("invites a collaborator with a hashed token and rejects the wrong email or an expired token", async () => {
    const { service, invites, roles } = memory();
    const project = await service.sponsor(staff, "pitch_ready", "user_staff");
    const invite = await service.invite(member, project.id, "Collab@example.com", "collaborator");
    expect(invite?.path).toMatch(/^\/app\/lab-projects\/invites\//);
    const token = invite?.path.split("/").pop() ?? "";
    expect(invites[0]?.tokenHash).toBe(createHash("sha256").update(token).digest("hex"));
    expect(JSON.stringify(invites[0])).not.toContain(token);
    await expect(service.acceptInvite(member, token)).rejects.toThrow(/invited email/);
    expect(roles.some((role) => role.role === "collaborator")).toBe(false);
    await service.acceptInvite(collaborator, token);
    expect(roles.some((role) => role.userId === "user_collab" && role.role === "collaborator")).toBe(true);
    await expect(service.acceptInvite(collaborator, token)).rejects.toThrow(/no longer valid/);
    invites[0]!.acceptedAt = null;
    invites[0]!.expiresAt = new Date(Date.now() - 1000).toISOString();
    await expect(service.acceptInvite(collaborator, token)).rejects.toThrow(/no longer valid/);
  });

  it("refuses to invite a service provider", async () => {
    const { service } = memory();
    const project = await service.sponsor(staff, "pitch_ready", "user_staff");
    await expect(service.invite(member, project.id, "person@example.com", "service_provider")).rejects.toThrow(
      /cannot be invited/,
    );
  });

  it("reports public sponsorship as a boolean only", async () => {
    const { service } = memory();
    expect(await service.isPubliclySponsored("harbor")).toBe(false);
    await service.sponsor(staff, "pitch_ready", "user_staff");
    expect(await service.isPubliclySponsored("harbor")).toBe(true);
  });
});
