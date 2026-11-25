import type { Actor } from "@/server/auth/actor";
import { createProjectService, type ProjectRecord, type ProjectRepository } from "@/server/projects/project-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

const manager: Actor = { tenantId: "tenant_acme", userId: "user_owner", email: "a@example.com", method: "session" };

function repository(): ProjectRepository & { rows: ProjectRecord[] } {
  const rows: ProjectRecord[] = [
    {
      id: "project_draft",
      tenantId: "tenant_acme",
      organizationId: null,
      title: "Draft",
      summary: "",
      slug: "draft-show",
      status: "draft",
      visibility: "listed",
      publicToken: "d".repeat(24),
      createdBy: "user_owner",
    },
    {
      id: "project_live",
      tenantId: "tenant_beta",
      organizationId: null,
      title: "Outcasts Only",
      summary: "A beta musical",
      slug: "outcasts-only",
      status: "published",
      visibility: "listed",
      publicToken: "l".repeat(24),
      createdBy: "user_other",
    },
  ];
  return {
    rows,
    async list(tenantId) {
      return rows.filter((row) => row.tenantId === tenantId);
    },
    async get(tenantId, id) {
      return rows.find((row) => row.id === id && row.tenantId === tenantId) ?? null;
    },
    async insert(project) {
      rows.push(project);
    },
    async addManager() {},
    async update(tenantId, id, patch) {
      const row = rows.find((item) => item.id === id && item.tenantId === tenantId);
      if (!row) {
        throw new Error("missing");
      }
      Object.assign(row, patch);
      return row;
    },
    async listListed() {
      return rows;
    },
    async getListedBySlug(slug) {
      return rows.find((row) => row.slug === slug) ?? null;
    },
    async getByToken(token) {
      return rows.find((row) => row.publicToken === token) ?? null;
    },
    async roles() {
      return [{ userId: "user_owner", role: "owner", organizationId: null }];
    },
    async projectRoles() {
      return [{ userId: "user_owner", role: "manager" }];
    },
  };
}

describe("project service", () => {
  it("hides drafts and other tenants from the public directory", async () => {
    const service = createProjectService(repository());
    await expect(service.listPublic()).resolves.toEqual([
      {
        id: "project_live",
        slug: "outcasts-only",
        title: "Outcasts Only",
        summary: "A beta musical",
        tenantId: "tenant_beta",
      },
    ]);
    await expect(service.getPublicBySlug("draft-show")).resolves.toBeNull();
  });

  it("rejects a project row leaked from another tenant", async () => {
    const repo = repository();
    repo.get = async () => repo.rows[1] ?? null;
    const service = createProjectService(repo);
    await expect(service.get(manager, "project_live")).rejects.toThrow(TenantScopeError);
  });

  it("reads an unlisted project only when it is published", async () => {
    const repo = repository();
    const token = "u".repeat(24);
    repo.rows.push({
      id: "project_link",
      tenantId: "tenant_acme",
      organizationId: null,
      title: "Private beta",
      summary: "",
      slug: "private-beta",
      status: "published",
      visibility: "unlisted",
      publicToken: token,
      createdBy: "user_owner",
    });
    const service = createProjectService(repo);
    await expect(service.getPublicByToken(token)).resolves.toMatchObject({ title: "Private beta" });
    await expect(service.listPublic()).resolves.not.toEqual(
      expect.arrayContaining([expect.objectContaining({ slug: "private-beta" })]),
    );
  });

  it("starts a new project as a draft", async () => {
    const service = createProjectService(repository());
    const project = await service.create(manager, { title: "Outcasts Only" });
    expect(project.status).toBe("draft");
    expect(project.visibility).toBe("unlisted");
    await expect(service.update({ ...manager, userId: "user_stranger" }, project.id, { status: "published" })).rejects.toThrow(
      ValidationError,
    );
  });
});
