import { randomBytes } from "node:crypto";
import type { Actor } from "@/server/auth/actor";
import { MATERIAL_KINDS, type MaterialKind } from "@/lib/pitch-kinds";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { assertPitchBlobPath } from "@/server/pitches/pitch-path";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export { MATERIAL_KINDS };
export type { MaterialKind };
export type PitchStatus = "draft" | "published";

export type PitchMaterial = {
  id: string;
  pitchId: string;
  kind: MaterialKind;
  title: string;
  body: string;
  url: string;
  pathname: string;
  contentType: string;
  position: number;
};

export type PitchDetail = {
  id: string;
  title: string;
  premise: string;
  outline: string;
  storyline: string;
  slug: string | null;
  status: PitchStatus;
  publishedAt: string | null;
  updatedAt: string;
  materials: PitchMaterial[];
};

export type PitchSummary = {
  id: string;
  title: string;
  slug: string | null;
  status: PitchStatus;
  updatedAt: string;
};

export type PublicMaterial = {
  kind: MaterialKind;
  title: string;
  body: string;
  url: string;
  contentType: string;
  position: number;
};

export type PublicPitch = {
  title: string;
  premise: string;
  outline: string;
  storyline: string;
  slug: string;
  authorName: string;
  materials: PublicMaterial[];
};

export type StoredPitch = PitchDetail & {
  tenantId: string;
  ownerUserId: string;
};

export type PitchRepository = {
  membership(userId: string): Promise<{ role: string } | null>;
  listOwned(userId: string): Promise<StoredPitch[]>;
  listAll(): Promise<StoredPitch[]>;
  find(id: string): Promise<StoredPitch | null>;
  insert(pitch: StoredPitch): Promise<void>;
  save(pitch: StoredPitch): Promise<void>;
  addMaterial(material: PitchMaterial & { tenantId: string }): Promise<void>;
  removeMaterial(pitchId: string, materialId: string): Promise<void>;
  slugOwner(slug: string): Promise<string | null>;
  findBySlug(slug: string): Promise<(PublicPitch & { status: PitchStatus }) | null>;
  listPublished(): Promise<Array<Pick<PublicPitch, "title" | "slug" | "authorName">>>;
};

export type PitchService = {
  create(actor: Actor, input: { title: string }): Promise<PitchDetail>;
  update(actor: Actor, id: string, input: PitchText): Promise<PitchDetail>;
  addMaterial(actor: Actor, id: string, input: MaterialInput): Promise<PitchDetail>;
  removeMaterial(actor: Actor, id: string, materialId: string): Promise<PitchDetail>;
  publish(actor: Actor, id: string): Promise<PitchDetail>;
  unpublish(actor: Actor, id: string): Promise<PitchDetail>;
  get(actor: Actor, id: string): Promise<PitchDetail | null>;
  list(actor: Actor): Promise<PitchSummary[]>;
  getPublic(slug: string): Promise<PublicPitch | null>;
  listPublished(): Promise<Array<Pick<PublicPitch, "title" | "slug" | "authorName">>>;
};

export type PitchText = {
  title?: string;
  premise?: string;
  outline?: string;
  storyline?: string;
  slug?: string;
};

export type MaterialInput = {
  kind: string;
  title?: string;
  body?: string;
  url?: string;
  pathname?: string;
  contentType?: string;
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function createId(prefix: string) {
  return `${prefix}_${randomBytes(12).toString("base64url")}`;
}

export function slugify(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function present(pitch: StoredPitch): PitchDetail {
  return {
    id: pitch.id,
    title: pitch.title,
    premise: pitch.premise,
    outline: pitch.outline,
    storyline: pitch.storyline,
    slug: pitch.slug,
    status: pitch.status,
    publishedAt: pitch.publishedAt,
    updatedAt: pitch.updatedAt,
    materials: pitch.materials,
  };
}

function summary(pitch: StoredPitch): PitchSummary {
  return {
    id: pitch.id,
    title: pitch.title,
    slug: pitch.slug,
    status: pitch.status,
    updatedAt: pitch.updatedAt,
  };
}

function isKind(value: string): value is MaterialKind {
  return (MATERIAL_KINDS as readonly string[]).includes(value);
}

async function accessOf(actor: Actor, repository: PitchRepository) {
  if (actor.method === "api-key") {
    if (actor.tenantId !== PLATFORM_TENANT_ID) {
      throw new TenantScopeError("platform membership required");
    }
    return { role: "staff" as const, userId: actor.userId };
  }
  if (!actor.userId) {
    throw new TenantScopeError("platform membership required");
  }
  const membership = await repository.membership(actor.userId);
  if (!membership || (membership.role !== "member" && membership.role !== "staff")) {
    throw new TenantScopeError("platform membership required");
  }
  return { role: membership.role === "staff" ? ("staff" as const) : ("member" as const), userId: actor.userId };
}

function canEdit(pitch: StoredPitch, userId: string | null, role: "staff" | "member") {
  return role === "staff" || pitch.ownerUserId === userId;
}

async function loadEditable(actor: Actor, repository: PitchRepository, id: string) {
  const access = await accessOf(actor, repository);
  const pitch = await repository.find(id);
  if (!pitch || pitch.tenantId !== PLATFORM_TENANT_ID) {
    throw new ValidationError("Pitch was not found");
  }
  if (!canEdit(pitch, access.userId, access.role)) {
    throw new TenantScopeError("Only the author or platform staff can change this pitch");
  }
  return pitch;
}

async function uniqueSlug(repository: PitchRepository, base: string, exceptId: string) {
  const root = base || "pitch";
  let candidate = root;
  let suffix = 2;
  while (true) {
    const owner = await repository.slugOwner(candidate);
    if (!owner || owner === exceptId) {
      return candidate;
    }
    candidate = `${root}-${suffix}`;
    suffix += 1;
  }
}

function assertTitle(title: string) {
  const trimmed = title.trim();
  if (!trimmed) {
    throw new ValidationError("A title is required");
  }
  if (trimmed.length > 140) {
    throw new ValidationError("A title can be at most 140 characters");
  }
  return trimmed;
}

export function createPitchService(repository: PitchRepository): PitchService {
  return {
    async create(actor, input) {
      const access = await accessOf(actor, repository);
      if (!access.userId) {
        throw new ValidationError("A platform member is required");
      }
      const title = assertTitle(input.title);
      const base = slugify(title);
      if (!base) {
        throw new ValidationError("Use a title that can become a public address");
      }
      const now = new Date().toISOString();
      const pitch: StoredPitch = {
        id: createId("pitch"),
        tenantId: PLATFORM_TENANT_ID,
        ownerUserId: access.userId,
        title,
        premise: "",
        outline: "",
        storyline: "",
        slug: await uniqueSlug(repository, base, ""),
        status: "draft",
        publishedAt: null,
        updatedAt: now,
        materials: [],
      };
      await repository.insert(pitch);
      return present(pitch);
    },
    async update(actor, id, input) {
      const pitch = await loadEditable(actor, repository, id);
      if (input.title !== undefined) {
        pitch.title = input.title.trim();
        if (pitch.title.length > 140) {
          throw new ValidationError("A title can be at most 140 characters");
        }
      }
      if (input.premise !== undefined) pitch.premise = input.premise;
      if (input.outline !== undefined) pitch.outline = input.outline;
      if (input.storyline !== undefined) pitch.storyline = input.storyline;
      if (input.slug !== undefined) {
        if (pitch.status === "published") {
          throw new ValidationError("Unpublish the pitch before changing its address");
        }
        const slug = input.slug.trim();
        if (!SLUG.test(slug) || slug.length > 80) {
          throw new ValidationError("Use a public address of lowercase letters, numbers, and hyphens");
        }
        const owner = await repository.slugOwner(slug);
        if (owner && owner !== pitch.id) {
          throw new ValidationError("That address is already used");
        }
        pitch.slug = slug;
      }
      pitch.updatedAt = new Date().toISOString();
      await repository.save(pitch);
      return present(pitch);
    },
    async addMaterial(actor, id, input) {
      const pitch = await loadEditable(actor, repository, id);
      if (!isKind(input.kind)) {
        throw new ValidationError("Unknown material kind");
      }
      const pathname = input.pathname ?? "";
      const url = input.kind === "link" ? (input.url ?? "").trim() : "";
      if (input.kind === "file" || input.kind === "artwork") {
        if (!pathname) {
          throw new ValidationError("A file needs a pathname");
        }
        assertPitchBlobPath(id, pathname);
      } else if (pathname) {
        throw new ValidationError("Only a file or artwork can store a pathname");
      }
      const material: PitchMaterial = {
        id: createId("material"),
        pitchId: pitch.id,
        kind: input.kind,
        title: (input.title ?? "").trim(),
        body: input.body ?? "",
        url,
        pathname: input.kind === "file" || input.kind === "artwork" ? pathname : "",
        contentType: input.contentType ?? "",
        position: pitch.materials.length,
      };
      await repository.addMaterial({ ...material, tenantId: PLATFORM_TENANT_ID });
      pitch.materials = [...pitch.materials, material];
      pitch.updatedAt = new Date().toISOString();
      await repository.save(pitch);
      return present(pitch);
    },
    async removeMaterial(actor, id, materialId) {
      const pitch = await loadEditable(actor, repository, id);
      if (!pitch.materials.some((material) => material.id === materialId)) {
        throw new ValidationError("Material was not found");
      }
      await repository.removeMaterial(pitch.id, materialId);
      pitch.materials = pitch.materials.filter((material) => material.id !== materialId);
      pitch.updatedAt = new Date().toISOString();
      await repository.save(pitch);
      return present(pitch);
    },
    async publish(actor, id) {
      const pitch = await loadEditable(actor, repository, id);
      assertTitle(pitch.title);
      const base = pitch.slug?.trim() || slugify(pitch.title);
      if (!base || !SLUG.test(base)) {
        throw new ValidationError("Use a title that can become a public address");
      }
      pitch.slug = await uniqueSlug(repository, base, pitch.id);
      pitch.status = "published";
      pitch.publishedAt = new Date().toISOString();
      pitch.updatedAt = pitch.publishedAt;
      await repository.save(pitch);
      return present(pitch);
    },
    async unpublish(actor, id) {
      const pitch = await loadEditable(actor, repository, id);
      pitch.status = "draft";
      pitch.publishedAt = null;
      pitch.updatedAt = new Date().toISOString();
      await repository.save(pitch);
      return present(pitch);
    },
    async get(actor, id) {
      const access = await accessOf(actor, repository);
      const pitch = await repository.find(id);
      if (!pitch || pitch.tenantId !== PLATFORM_TENANT_ID) {
        return null;
      }
      if (!canEdit(pitch, access.userId, access.role)) {
        throw new TenantScopeError("Only the author or platform staff can read this pitch");
      }
      return present(pitch);
    },
    async list(actor) {
      const access = await accessOf(actor, repository);
      const rows = access.role === "staff" ? await repository.listAll() : await repository.listOwned(access.userId ?? "");
      return rows.filter((pitch) => pitch.tenantId === PLATFORM_TENANT_ID).map(summary);
    },
    async getPublic(slug) {
      const pitch = await repository.findBySlug(slug);
      if (!pitch || pitch.status !== "published") {
        return null;
      }
      return {
        title: pitch.title,
        premise: pitch.premise,
        outline: pitch.outline,
        storyline: pitch.storyline,
        slug: pitch.slug,
        authorName: pitch.authorName,
        materials: pitch.materials,
      };
    },
    async listPublished() {
      const rows = await repository.listPublished();
      return rows.filter((pitch) => pitch.slug);
    },
  };
}
