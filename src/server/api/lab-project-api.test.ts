import { createApi } from "@/server/api/create-api";
import type { Actor } from "@/server/auth/actor";
import type { CastingService } from "@/server/casting/casting-service";
import type { NotesService } from "@/server/notes/notes-service";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type { PitchService } from "@/server/pitches/pitch-service";
import type { RatingService } from "@/server/pitches/rating-service";
import type { StaffDecisionService } from "@/server/pitches/staff-decision-service";
import {
  createLabProjectService,
  type LabPitch,
  type LabProjectRepository,
  type StoredInvite,
  type StoredProject,
  type StoredRole,
} from "@/server/projects/lab-project-service";
import type { ProjectService } from "@/server/projects/project-service";
import { TenantScopeError } from "@/server/tenancy/errors";

function app(eligible = true) {
  const pitches = new Map<string, LabPitch>([
    ["pitch_ready", { id: "pitch_ready", title: "Harbor", slug: "harbor", ownerUserId: "user_author", status: "published" }],
    ["pitch_other", { id: "pitch_other", title: "Other", slug: "other", ownerUserId: "user_author", status: "published" }],
  ]);
  const projects: StoredProject[] = [];
  const roles: StoredRole[] = [];
  const invites: StoredInvite[] = [];
  const legacyProjects: string[] = [];
  const repository: LabProjectRepository = {
    async pitch(id) {
      return pitches.get(id) ?? null;
    },
    async pitchBySlug(slug) {
      return [...pitches.values()].find((pitch) => pitch.slug === slug) ?? null;
    },
    async isStaff(userId) {
      return userId === "user_staff" || userId === "user_other";
    },
    async staffUsers() {
      return [{ userId: "user_staff", name: "Staff", email: "staff@example.com" }];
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
    async people() {
      return [
        { userId: "user_author", name: "Author", email: "author@example.com" },
        { userId: "user_staff", name: "Staff", email: "staff@example.com" },
        { userId: "user_collab", name: "Collab", email: "collab@example.com" },
      ];
    },
    async createProject(project, nextRoles) {
      projects.push(project);
      roles.push(...nextRoles);
    },
    async createInvite(invite) {
      invites.push(invite);
    },
    async inviteByHash(hash) {
      return invites.find((invite) => invite.tokenHash === hash) ?? null;
    },
    async acceptInvite(inviteId, role) {
      const invite = invites.find((item) => item.id === inviteId);
      if (invite) invite.acceptedAt = new Date().toISOString();
      roles.push(role);
    },
    async replaceManager() {
      throw new Error("unused");
    },
  };
  const actors = new Map<string, Actor>([
    ["wak_staff", { tenantId: PLATFORM_TENANT_ID, userId: "user_staff", email: "staff@example.com", method: "session" }],
    ["wak_author", { tenantId: PLATFORM_TENANT_ID, userId: "user_author", email: "author@example.com", method: "session" }],
    ["wak_collab", { tenantId: PLATFORM_TENANT_ID, userId: "user_collab", email: "collab@example.com", method: "session" }],
    ["wak_school", { tenantId: "tenant_school", userId: null, email: null, method: "api-key" }],
  ]);
  const api = createApi({
    authenticate: async (request) => actors.get(request.headers.get("x-api-key") ?? "") ?? null,
    notes: { list: async () => [] } as unknown as NotesService,
    projects: { list: async () => legacyProjects } as unknown as ProjectService,
    casting: { listNeeds: async () => [] } as unknown as CastingService,
    platform: { me: async () => ({ role: null, tenantKind: "producer" }) } as never,
    pitches: { listPublished: async () => [] } as unknown as PitchService,
    ratings: { summary: async () => { throw new Error("unused"); } } as unknown as RatingService,
    decisions: { listQueue: async () => [] } as unknown as StaffDecisionService,
    labProjects: createLabProjectService(repository, {
      requireStaff: async (actor) => {
        if (actor.userId === "user_staff") return;
        throw new TenantScopeError("staff required");
      },
      isEligible: async () => eligible,
      send: async () => undefined,
      appUrl: "https://musicallab.org",
    }),
    credits: { list: async () => [] } as never,
    company: { listCharacters: async () => [] } as never,
    script: { tree: async () => null } as never,
    songs: { list: async () => null } as never,
    labNotes: { listNotes: async () => null } as never,
    labAssets: { listAssets: async () => null } as never,
    versions: { listVersions: async () => null } as never,
    plans: { getPlan: async () => null } as never,
    campaigns: { getCampaign: async () => null } as never,
    demos: { status: async () => null } as never,
    vetting: { status: async () => null } as never,
    betas: { status: async () => null } as never,
    catalogs: { listCatalog: async () => [] } as never,
    licenses: { accept: async () => null } as never,
    deliveries: { readScene: async () => null } as never,
    people: { list: async () => null } as never,
    auditions: { publish: async () => null } as never,
    schedule: { list: async () => null } as never,
    announcements: { send: async () => null } as never,
    chat: { listChannels: async () => null } as never,
    tickets: { createOffer: async () => null } as never,
  });
  return { api, projects, invites, legacyProjects };
}

describe("lab project API", () => {
  it("returns 400 and writes nothing when the pitch is not eligible", async () => {
    const { api, projects, legacyProjects } = app(false);
    const response = await api.request("http://localhost/api/v1/staff/pitches/pitch_ready/sponsor", {
      method: "POST",
      headers: { "x-api-key": "wak_staff", "content-type": "application/json" },
      body: JSON.stringify({ projectManagerUserId: "user_staff" }),
    });
    expect(response.status).toBe(400);
    expect(projects).toEqual([]);
    expect(legacyProjects).toEqual([]);
  });

  it("hides another project from a collaborator and from a producer credential", async () => {
    const { api } = app();
    const first = await api.request("http://localhost/api/v1/staff/pitches/pitch_ready/sponsor", {
      method: "POST",
      headers: { "x-api-key": "wak_staff", "content-type": "application/json" },
      body: JSON.stringify({ projectManagerUserId: "user_staff" }),
    });
    const second = await api.request("http://localhost/api/v1/staff/pitches/pitch_other/sponsor", {
      method: "POST",
      headers: { "x-api-key": "wak_staff", "content-type": "application/json" },
      body: JSON.stringify({ projectManagerUserId: "user_staff" }),
    });
    const home = (await first.json()) as { project: { id: string } };
    const other = (await second.json()) as { project: { id: string } };
    const invited = await api.request(`http://localhost/api/v1/lab-projects/${home.project.id}/invites`, {
      method: "POST",
      headers: { "x-api-key": "wak_author", "content-type": "application/json" },
      body: JSON.stringify({ email: "collab@example.com", role: "collaborator" }),
    });
    const { invite } = (await invited.json()) as { invite: { path: string } };
    const token = invite.path.split("/").pop() ?? "";
    const accepted = await api.request("http://localhost/api/v1/lab-projects/invites/accept", {
      method: "POST",
      headers: { "x-api-key": "wak_collab", "content-type": "application/json" },
      body: JSON.stringify({ token }),
    });
    expect(accepted.status).toBe(200);
    const hidden = await api.request(`http://localhost/api/v1/lab-projects/${other.project.id}`, {
      headers: { "x-api-key": "wak_collab" },
    });
    expect(hidden.status).toBe(404);
    const producer = await api.request("http://localhost/api/v1/lab-projects", { headers: { "x-api-key": "wak_school" } });
    expect(producer.status).toBe(200);
    const body = await producer.text();
    expect(body).not.toContain("tenant_musical_lab");
    expect(body).not.toContain("Harbor");
    const staff = await api.request("http://localhost/api/v1/lab-projects", { headers: { "x-api-key": "wak_staff" } });
    expect(await staff.json()).toEqual(expect.objectContaining({ projects: expect.arrayContaining([expect.objectContaining({ title: "Harbor" })]) }));
  });

  it("rejects an expired invite", async () => {
    const { api, invites } = app();
    const created = await api.request("http://localhost/api/v1/staff/pitches/pitch_ready/sponsor", {
      method: "POST",
      headers: { "x-api-key": "wak_staff", "content-type": "application/json" },
      body: JSON.stringify({ projectManagerUserId: "user_staff" }),
    });
    const { project } = (await created.json()) as { project: { id: string } };
    const invited = await api.request(`http://localhost/api/v1/lab-projects/${project.id}/invites`, {
      method: "POST",
      headers: { "x-api-key": "wak_author", "content-type": "application/json" },
      body: JSON.stringify({ email: "collab@example.com", role: "voter" }),
    });
    const { invite } = (await invited.json()) as { invite: { path: string } };
    invites[0]!.expiresAt = new Date(Date.now() - 1000).toISOString();
    const accepted = await api.request("http://localhost/api/v1/lab-projects/invites/accept", {
      method: "POST",
      headers: { "x-api-key": "wak_collab", "content-type": "application/json" },
      body: JSON.stringify({ token: invite.path.split("/").pop() }),
    });
    expect(accepted.status).toBe(400);
  });
});
