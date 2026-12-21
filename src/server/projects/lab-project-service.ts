import { randomBytes } from "node:crypto";
import type { InviteRole, LabRole } from "@/lib/lab-project";
import type { Actor } from "@/server/auth/actor";
import type { PlatformService } from "@/server/platform/platform-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";
import { createId, hashToken } from "@/server/ids";

export type LabPitch = {
  id: string;
  title: string;
  slug: string | null;
  ownerUserId: string;
  status: "draft" | "published";
};

export type StoredProject = {
  id: string;
  pitchId: string;
  title: string;
  slug: string;
  workflowPhase: string;
  catalogStatus: string;
  publicAvailable: boolean;
};

export type StoredRole = {
  id: string;
  projectId: string;
  userId: string;
  role: LabRole;
};

export type StoredInvite = {
  id: string;
  projectId: string;
  email: string;
  role: InviteRole;
  tokenHash: string;
  expiresAt: string;
  acceptedAt: string | null;
};

export type Person = { userId: string; name: string; email: string };

export type LabProjectRepository = {
  pitch(id: string): Promise<LabPitch | null>;
  pitchBySlug(slug: string): Promise<LabPitch | null>;
  isStaff(userId: string): Promise<boolean>;
  staffUsers(): Promise<Person[]>;
  projectByPitch(pitchId: string): Promise<StoredProject | null>;
  project(id: string): Promise<StoredProject | null>;
  projects(): Promise<StoredProject[]>;
  roles(projectId: string): Promise<StoredRole[]>;
  rolesForUser(userId: string): Promise<StoredRole[]>;
  people(userIds: string[]): Promise<Person[]>;
  createProject(project: StoredProject, roles: StoredRole[]): Promise<void>;
  createInvite(invite: StoredInvite): Promise<void>;
  inviteByHash(hash: string): Promise<StoredInvite | null>;
  acceptInvite(inviteId: string, role: StoredRole): Promise<void>;
  replaceManager(projectId: string, role: StoredRole): Promise<void>;
};

export type ProjectRoleView = {
  userId: string;
  name: string;
  email: string;
  role: LabRole;
};

export type LabProjectView = StoredProject & {
  roles: ProjectRoleView[];
  canInvite: boolean;
  canWrite: boolean;
};

export type LabProjectService = {
  sponsor(actor: Actor, pitchId: string, projectManagerUserId: string): Promise<LabProjectView>;
  list(actor: Actor): Promise<StoredProject[]>;
  get(actor: Actor, projectId: string): Promise<LabProjectView | null>;
  invite(actor: Actor, projectId: string, email: string, role: string): Promise<{ email: string; role: InviteRole; path: string } | null>;
  previewInvite(actor: Actor, token: string): Promise<{ title: string; role: string; email: string; accountEmail: string; wrongAccount: boolean }>;
  acceptInvite(actor: Actor, token: string): Promise<{ projectId: string }>;
  replaceProjectManager(actor: Actor, projectId: string, userId: string): Promise<LabProjectView>;
  listStaff(actor: Actor): Promise<Person[]>;
  projectIdForPitch(actor: Actor, pitchId: string): Promise<string | null>;
  isPubliclySponsored(slug: string): Promise<boolean>;
};

const INVITE_ROLES = new Set<InviteRole>(["collaborator", "voter", "commenter"]);
const FOURTEEN_DAYS = 14 * 24 * 60 * 60 * 1000;

function canManage(roles: StoredRole[], userId: string | null) {
  return roles.some((role) => role.userId === userId && (role.role === "owner" || role.role === "project_manager"));
}

function canWriteScript(roles: StoredRole[], userId: string | null) {
  return roles.some(
    (role) => role.userId === userId && (role.role === "owner" || role.role === "project_manager" || role.role === "collaborator"),
  );
}

async function isStaffActor(actor: Actor, platform: Pick<PlatformService, "requireStaff">) {
  try {
    await platform.requireStaff(actor);
    return true;
  } catch (error) {
    if (error instanceof TenantScopeError) {
      return false;
    }
    throw error;
  }
}

export function createLabProjectService(
  repository: LabProjectRepository,
  deps: {
    requireStaff: PlatformService["requireStaff"];
    isEligible: (pitchId: string) => Promise<boolean>;
    send: (message: { to: string; subject: string; text: string }) => Promise<void>;
    appUrl: string;
  },
): LabProjectService {
  async function present(actor: Actor, project: StoredProject): Promise<LabProjectView> {
    const roles = await repository.roles(project.id);
    const people = await repository.people(roles.map((role) => role.userId));
    const staff = await isStaffActor(actor, deps);
    return {
      ...project,
      roles: roles.map((role) => {
        const person = people.find((item) => item.userId === role.userId);
        return {
          userId: role.userId,
          name: person?.name ?? "",
          email: person?.email ?? "",
          role: role.role,
        };
      }),
      canInvite: canManage(roles, actor.userId),
      canWrite: staff || canWriteScript(roles, actor.userId),
    };
  }

  async function visible(actor: Actor, projectId: string) {
    const project = await repository.project(projectId);
    if (!project) {
      return null;
    }
    if (await isStaffActor(actor, deps)) {
      return project;
    }
    if (!actor.userId) {
      return null;
    }
    const roles = await repository.rolesForUser(actor.userId);
    return roles.some((role) => role.projectId === projectId) ? project : null;
  }

  return {
    async sponsor(actor, pitchId, projectManagerUserId) {
      await deps.requireStaff(actor);
      const existing = await repository.projectByPitch(pitchId);
      if (existing) {
        return present(actor, existing);
      }
      if (!(await deps.isEligible(pitchId))) {
        throw new ValidationError("This pitch is not eligible for sponsorship");
      }
      const pitch = await repository.pitch(pitchId);
      if (!pitch || pitch.status !== "published" || !pitch.slug) {
        throw new ValidationError("Only a published pitch can be sponsored");
      }
      if (!(await repository.isStaff(projectManagerUserId))) {
        throw new ValidationError("The project manager must be platform staff");
      }
      const project: StoredProject = {
        id: createId("lab"),
        pitchId,
        title: pitch.title,
        slug: pitch.slug,
        workflowPhase: "planning",
        catalogStatus: "in_development",
        publicAvailable: false,
      };
      const owner: StoredRole = { id: createId("lab_role"), projectId: project.id, userId: pitch.ownerUserId, role: "owner" };
      const manager: StoredRole = {
        id: createId("lab_role"),
        projectId: project.id,
        userId: projectManagerUserId,
        role: "project_manager",
      };
      await repository.createProject(project, [owner, manager]);
      return present(actor, project);
    },
    async list(actor) {
      if (await isStaffActor(actor, deps)) {
        return repository.projects();
      }
      if (!actor.userId) {
        return [];
      }
      const roles = await repository.rolesForUser(actor.userId);
      const ids = new Set(roles.map((role) => role.projectId));
      const projects = await repository.projects();
      return projects.filter((project) => ids.has(project.id));
    },
    async get(actor, projectId) {
      const project = await visible(actor, projectId);
      if (!project) {
        return null;
      }
      return present(actor, project);
    },
    async invite(actor, projectId, email, role) {
      const project = await visible(actor, projectId);
      if (!project) {
        return null;
      }
      const roles = await repository.roles(projectId);
      if (!canManage(roles, actor.userId)) {
        throw new TenantScopeError("You cannot invite people to this project");
      }
      if (!INVITE_ROLES.has(role as InviteRole)) {
        throw new ValidationError("That role cannot be invited");
      }
      const address = email.trim().toLowerCase();
      if (!address.includes("@")) {
        throw new ValidationError("Enter an email address");
      }
      const token = randomBytes(24).toString("base64url");
      const path = `/app/lab-projects/invites/${token}`;
      await repository.createInvite({
        id: createId("lab_invite"),
        projectId,
        email: address,
        role: role as InviteRole,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + FOURTEEN_DAYS).toISOString(),
        acceptedAt: null,
      });
      const link = deps.appUrl ? `${deps.appUrl}${path}` : path;
      await deps.send({
        to: address,
        subject: "Join a lab project on Musical Lab",
        text: `Open this link to join: ${link}`,
      });
      return { email: address, role: role as InviteRole, path };
    },
    async previewInvite(actor, token) {
      if (!actor.userId) throw new ValidationError("Sign in is required");
      const invite = await repository.inviteByHash(hashToken(token));
      const email = actor.email?.trim().toLowerCase() ?? "";
      if (!invite || invite.acceptedAt || Date.parse(invite.expiresAt) < Date.now()) {
        throw new ValidationError("This invite is no longer valid");
      }
      const project = await repository.project(invite.projectId);
      if (!project) throw new ValidationError("This invite is no longer valid");
      return {
        title: project.title,
        role: invite.role,
        email: invite.email,
        accountEmail: actor.email ?? "",
        wrongAccount: !email || invite.email !== email,
      };
    },
    async acceptInvite(actor, token) {
      if (!actor.userId) {
        throw new ValidationError("Sign in is required");
      }
      const invite = await repository.inviteByHash(hashToken(token));
      const email = actor.email?.trim().toLowerCase() ?? "";
      if (!invite || invite.acceptedAt || Date.parse(invite.expiresAt) < Date.now()) {
        throw new ValidationError("This invite is no longer valid");
      }
      if (!email || invite.email !== email) {
        throw new ValidationError("Sign in with the invited email address");
      }
      await repository.acceptInvite(invite.id, {
        id: createId("lab_role"),
        projectId: invite.projectId,
        userId: actor.userId,
        role: invite.role,
      });
      return { projectId: invite.projectId };
    },
    async replaceProjectManager(actor, projectId, userId) {
      await deps.requireStaff(actor);
      const project = await repository.project(projectId);
      if (!project) {
        throw new ValidationError("Project was not found");
      }
      if (!(await repository.isStaff(userId))) {
        throw new ValidationError("The project manager must be platform staff");
      }
      const before = await repository.roles(projectId);
      if (!before.some((role) => role.role === "owner")) {
        throw new ValidationError("The owner role cannot be removed");
      }
      await repository.replaceManager(projectId, {
        id: createId("lab_role"),
        projectId,
        userId,
        role: "project_manager",
      });
      return present(actor, project);
    },
    async listStaff(actor) {
      await deps.requireStaff(actor);
      return repository.staffUsers();
    },
    async projectIdForPitch(actor, pitchId) {
      await deps.requireStaff(actor);
      const project = await repository.projectByPitch(pitchId);
      return project?.id ?? null;
    },
    async isPubliclySponsored(slug) {
      const pitch = await repository.pitchBySlug(slug);
      if (!pitch || pitch.status !== "published") {
        return false;
      }
      const project = await repository.projectByPitch(pitch.id);
      return Boolean(project);
    },
  };
}
