import type { Actor } from "@/server/auth/actor";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { createPitchService, type PitchRepository, type StoredPitch } from "@/server/pitches/pitch-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

function memory() {
  const pitches: StoredPitch[] = [];
  const names = new Map<string, string>([
    ["user_author", "Ada"],
    ["user_other", "Bea"],
  ]);
  const roles = new Map<string, string>([
    ["user_author", "member"],
    ["user_other", "member"],
    ["user_staff", "staff"],
  ]);
  const reads: string[] = [];
  const repository: PitchRepository = {
    async membership(userId) {
      const role = roles.get(userId);
      return role ? { role } : null;
    },
    async listOwned(userId) {
      reads.push(`owned:${userId}`);
      return pitches.filter((pitch) => pitch.ownerUserId === userId);
    },
    async listAll() {
      reads.push("all");
      return pitches;
    },
    async find(id) {
      reads.push(`find:${id}`);
      return pitches.find((pitch) => pitch.id === id) ?? null;
    },
    async insert(pitch) {
      pitches.push(pitch);
    },
    async save(pitch) {
      const index = pitches.findIndex((item) => item.id === pitch.id);
      if (index >= 0) {
        pitches[index] = pitch;
      }
    },
    async addMaterial() {},
    async removeMaterial(pitchId, materialId) {
      const pitch = pitches.find((item) => item.id === pitchId);
      if (!pitch) return;
      pitch.materials = pitch.materials.filter((item) => item.id !== materialId);
    },
    async slugOwner(slug) {
      return pitches.find((pitch) => pitch.slug === slug)?.id ?? null;
    },
    async findBySlug(slug) {
      const pitch = pitches.find((item) => item.slug === slug) ?? null;
      if (!pitch) return null;
      return {
        status: pitch.status,
        title: pitch.title,
        premise: pitch.premise,
        outline: pitch.outline,
        storyline: pitch.storyline,
        slug: pitch.slug ?? "",
        authorName: names.get(pitch.ownerUserId) ?? "",
        materials: pitch.materials.map((material) => ({
          id: material.id,
          kind: material.kind,
          title: material.title,
          body: material.body,
          url: material.url,
          contentType: material.contentType,
          position: material.position,
          hasFile: Boolean(material.pathname),
        })),
      };
    },
    async findPublishedMaterial(slug, materialId) {
      const pitch = pitches.find((item) => item.slug === slug && item.status === "published");
      const material = pitch?.materials.find((item) => item.id === materialId);
      if (!material?.pathname) return null;
      return { pathname: material.pathname, contentType: material.contentType, title: material.title };
    },
    async listPublished() {
      return pitches
        .filter((pitch) => pitch.status === "published" && pitch.slug)
        .map((pitch) => ({
          title: pitch.title,
          slug: pitch.slug ?? "",
          authorName: names.get(pitch.ownerUserId) ?? "",
        }));
    },
  };
  return { repository, pitches, reads };
}

const author: Actor = { tenantId: "tenant_school", userId: "user_author", email: null, method: "session" };
const other: Actor = { tenantId: "tenant_school", userId: "user_other", email: null, method: "session" };
const producer: Actor = { tenantId: "tenant_school", userId: null, email: null, method: "api-key" };

describe("pitch service", () => {
  it("stores a draft on the platform tenant and hides it from another member", async () => {
    const { repository, pitches } = memory();
    const service = createPitchService(repository);
    const created = await service.create(author, { title: "The River Show" });
    expect(created.status).toBe("draft");
    expect(pitches[0]?.tenantId).toBe(PLATFORM_TENANT_ID);
    expect(pitches[0]?.ownerUserId).toBe("user_author");
    expect(created).not.toHaveProperty("ownerUserId");

    await expect(service.update(other, created.id, { title: "Stolen" })).rejects.toThrow(TenantScopeError);
    expect(pitches[0]?.title).toBe("The River Show");
    await expect(service.list(other)).resolves.toEqual([]);
    await expect(service.getPublic("the-river-show")).resolves.toBeNull();
  });

  it("refuses to publish a blank title", async () => {
    const { repository, pitches } = memory();
    const service = createPitchService(repository);
    const created = await service.create(author, { title: "Working title" });
    await service.update(author, created.id, { title: "   " });
    await expect(service.publish(author, created.id)).rejects.toThrow(ValidationError);
    expect(pitches[0]?.status).toBe("draft");
  });

  it("rejects a file pathname outside the pitch prefix", async () => {
    const { repository } = memory();
    const service = createPitchService(repository);
    const created = await service.create(author, { title: "Songs" });
    const outside = [
      "tenants/tenant_school/pitches/file.pdf",
      `tenants/${PLATFORM_TENANT_ID}/secret.pdf`,
      `tenants/${PLATFORM_TENANT_ID}/pitches/${created.id}/../secret.pdf`,
      `tenants/${PLATFORM_TENANT_ID}/pitches/pitch_other/file.pdf`,
    ];
    for (const pathname of outside) {
      await expect(
        service.addMaterial(author, created.id, { kind: "file", title: "Score", pathname, contentType: "application/pdf" }),
      ).rejects.toThrow(TenantScopeError);
    }
    const saved = await service.addMaterial(author, created.id, {
      kind: "file",
      title: "Score",
      pathname: `tenants/${PLATFORM_TENANT_ID}/pitches/${created.id}/score.pdf`,
      contentType: "application/pdf",
    });
    expect(saved.materials[0]?.pathname).toContain(`/pitches/${created.id}/`);
  });

  it("lets the author and the public read a published file, and hides a draft file", async () => {
    const { repository } = memory();
    const service = createPitchService(repository);
    const created = await service.create(author, { title: "Songs" });
    const pathname = `tenants/${PLATFORM_TENANT_ID}/pitches/${created.id}/score.pdf`;
    const saved = await service.addMaterial(author, created.id, {
      kind: "file",
      title: "Score",
      pathname,
      contentType: "application/pdf",
    });
    const materialId = saved.materials[0]?.id ?? "";

    await expect(service.readMaterialFile(author, created.id, materialId)).resolves.toEqual({
      pathname,
      contentType: "application/pdf",
      title: "Score",
    });
    await expect(service.readMaterialFile(other, created.id, materialId)).rejects.toThrow(TenantScopeError);
    await expect(service.readMaterialFile(producer, created.id, materialId)).rejects.toThrow(TenantScopeError);
    await expect(service.readPublicMaterialFile("songs", materialId)).resolves.toBeNull();

    const published = await service.publish(author, created.id);
    await expect(service.readPublicMaterialFile(published.slug ?? "", materialId)).resolves.toEqual({
      pathname,
      contentType: "application/pdf",
      title: "Score",
    });
    expect(published).not.toHaveProperty("ownerUserId");
  });

  it("returns a published pitch to the public and hides it again when unpublished", async () => {
    const { repository } = memory();
    const service = createPitchService(repository);
    const created = await service.create(author, { title: "The River Show" });
    await service.addMaterial(author, created.id, { kind: "theme", title: "Opening", body: "A quiet river." });
    await expect(service.getPublic(created.slug ?? "")).resolves.toBeNull();

    const published = await service.publish(author, created.id);
    const page = await service.getPublic(published.slug ?? "");
    expect(page).toMatchObject({
      title: "The River Show",
      slug: "the-river-show",
      authorName: "Ada",
    });
    expect(page).not.toHaveProperty("ownerUserId");
    expect(page?.materials[0]?.body).toBe("A quiet river.");

    await service.unpublish(author, created.id);
    await expect(service.getPublic("the-river-show")).resolves.toBeNull();
  });

  it("does not read platform pitches for a producer credential", async () => {
    const { repository, reads, pitches } = memory();
    const service = createPitchService(repository);
    const created = await service.create(author, { title: "Private" });
    reads.length = 0;
    await expect(service.update(producer, created.id, { title: "Nope" })).rejects.toThrow(TenantScopeError);
    await expect(service.list(producer)).rejects.toThrow(TenantScopeError);
    expect(reads).toEqual([]);
    expect(pitches[0]?.title).toBe("Private");
  });

  it("lets staff read another member's draft", async () => {
    const { repository } = memory();
    const service = createPitchService(repository);
    const created = await service.create(author, { title: "Draft for staff" });
    const staff: Actor = { tenantId: PLATFORM_TENANT_ID, userId: "user_staff", email: null, method: "session" };
    await expect(service.list(staff)).resolves.toEqual([
      expect.objectContaining({ id: created.id, title: "Draft for staff" }),
    ]);
  });
});
