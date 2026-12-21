import { withScope } from "@/server/db/scoped";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import {
  MATERIAL_KINDS,
  type MaterialKind,
  type PitchMaterial,
  type PitchRepository,
  type PitchStatus,
  type PublicPitch,
  type StoredPitch,
} from "@/server/pitches/pitch-service";
import { text } from "@/server/db/row";

function iso(value: unknown) {
  if (value instanceof Date) {
    return value.toISOString();
  }
  return typeof value === "string" ? value : null;
}

function statusOf(value: unknown): PitchStatus {
  return value === "published" ? "published" : "draft";
}

function kindOf(value: unknown): MaterialKind {
  if (typeof value === "string" && (MATERIAL_KINDS as readonly string[]).includes(value)) {
    return value as MaterialKind;
  }
  return "note";
}

function materialOf(row: Record<string, unknown>): PitchMaterial {
  return {
    id: text(row.id),
    pitchId: text(row.pitchId),
    kind: kindOf(row.kind),
    title: text(row.title),
    body: text(row.body),
    url: text(row.url),
    pathname: text(row.pathname),
    contentType: text(row.contentType),
    position: typeof row.position === "number" ? row.position : 0,
  };
}

function pitchOf(row: Record<string, unknown>, materials: PitchMaterial[]): StoredPitch {
  return {
    id: text(row.id),
    tenantId: text(row.tenantId) || PLATFORM_TENANT_ID,
    ownerUserId: text(row.ownerUserId),
    title: text(row.title),
    premise: text(row.premise),
    outline: text(row.outline),
    storyline: text(row.storyline),
    slug: typeof row.slug === "string" ? row.slug : null,
    status: statusOf(row.status),
    publishedAt: iso(row.publishedAt),
    updatedAt: iso(row.updatedAt) ?? new Date(0).toISOString(),
    materials,
  };
}

async function materialsFor(pitchId: string) {
  const rows = await withScope({ type: "tenant", tenantId: PLATFORM_TENANT_ID }, async (db) =>
    db.pitchMaterial.findMany({ where: { pitchId }, orderBy: { position: "asc" } }),
  );
  return rows.map(materialOf);
}

function publicMaterial(material: PitchMaterial): PublicPitch["materials"][number] {
  return {
    id: material.id,
    kind: material.kind,
    title: material.title,
    body: material.body,
    url: material.url,
    contentType: material.contentType,
    position: material.position,
    hasFile: Boolean(material.pathname),
  };
}

export function pitchRepository(): PitchRepository {
  return {
    async membership(userId) {
      const row = await withScope({ type: "tenant", tenantId: PLATFORM_TENANT_ID }, async (db) =>
        db.membership.findFirst({ where: { userId } }),
      );
      if (!row || typeof row.role !== "string") {
        return null;
      }
      return { role: row.role };
    },
    async listOwned(userId) {
      const rows = await withScope({ type: "tenant", tenantId: PLATFORM_TENANT_ID }, async (db) =>
        db.pitch.findMany({ where: { ownerUserId: userId }, orderBy: { updatedAt: "desc" } }),
      );
      return rows.map((row) => pitchOf(row, []));
    },
    async listAll() {
      const rows = await withScope({ type: "tenant", tenantId: PLATFORM_TENANT_ID }, async (db) =>
        db.pitch.findMany({ orderBy: { updatedAt: "desc" } }),
      );
      return rows.map((row) => pitchOf(row, []));
    },
    async find(id) {
      const row = await withScope({ type: "tenant", tenantId: PLATFORM_TENANT_ID }, async (db) =>
        db.pitch.findFirst({ where: { id } }),
      );
      if (!row) {
        return null;
      }
      return pitchOf(row, await materialsFor(text(row.id)));
    },
    async insert(pitch) {
      await withScope({ type: "tenant", tenantId: PLATFORM_TENANT_ID }, async (db) => {
        await db.pitch.create({
          data: {
            id: pitch.id,
            tenantId: PLATFORM_TENANT_ID,
            ownerUserId: pitch.ownerUserId,
            title: pitch.title,
            premise: pitch.premise,
            outline: pitch.outline,
            storyline: pitch.storyline,
            slug: pitch.slug,
            status: pitch.status,
            publishedAt: pitch.publishedAt ? new Date(pitch.publishedAt) : null,
          },
        });
      });
    },
    async save(pitch) {
      await withScope({ type: "tenant", tenantId: PLATFORM_TENANT_ID }, async (db) => {
        await db.pitch.updateMany({
          where: { id: pitch.id },
          data: {
            title: pitch.title,
            premise: pitch.premise,
            outline: pitch.outline,
            storyline: pitch.storyline,
            slug: pitch.slug,
            status: pitch.status,
            publishedAt: pitch.publishedAt ? new Date(pitch.publishedAt) : null,
          },
        });
      });
    },
    async addMaterial(material) {
      await withScope({ type: "tenant", tenantId: PLATFORM_TENANT_ID }, async (db) => {
        await db.pitchMaterial.create({
          data: {
            id: material.id,
            tenantId: PLATFORM_TENANT_ID,
            pitchId: material.pitchId,
            kind: material.kind,
            title: material.title,
            body: material.body,
            url: material.url,
            pathname: material.pathname,
            contentType: material.contentType,
            position: material.position,
          },
        });
      });
    },
    async removeMaterial(pitchId, materialId) {
      await withScope({ type: "tenant", tenantId: PLATFORM_TENANT_ID }, async (db) => {
        await db.pitchMaterial.deleteMany({ where: { id: materialId, pitchId } });
      });
    },
    async slugOwner(slug) {
      const row = await withScope({ type: "tenant", tenantId: PLATFORM_TENANT_ID }, async (db) =>
        db.pitch.findFirst({ where: { slug } }),
      );
      return row ? text(row.id) : null;
    },
    async findBySlug(slug) {
      return withScope({ type: "public-pitch" }, async (db) => {
        const row = await db.pitch.findFirst({ where: { slug } });
        if (!row || typeof row.slug !== "string") {
          return null;
        }
        const materials = await db.pitchMaterial.findMany({
          where: { pitchId: text(row.id) },
          orderBy: { position: "asc" },
        });
        const names = await db.$queryRaw<Array<{ display_name: string | null }>>`
          SELECT up.display_name
          FROM user_profiles up
          WHERE EXISTS (
            SELECT 1 FROM pitches p
            WHERE p.owner_user_id = up.user_id
              AND p.slug = ${slug}
              AND p.status = 'published'
          )
          LIMIT 1
        `;
        return {
          status: statusOf(row.status),
          title: text(row.title),
          premise: text(row.premise),
          outline: text(row.outline),
          storyline: text(row.storyline),
          slug: text(row.slug),
          authorName: names[0]?.display_name ?? "",
          materials: materials.map((item) => publicMaterial(materialOf(item))),
        };
      });
    },
    async findPublishedMaterial(slug, materialId) {
      return withScope({ type: "public-pitch" }, async (db) => {
        const pitch = await db.pitch.findFirst({ where: { slug } });
        if (!pitch || pitch.status !== "published") return null;
        const material = await db.pitchMaterial.findFirst({
          where: { id: materialId, pitchId: text(pitch.id) },
        });
        if (!material) return null;
        const pathname = text(material.pathname);
        if (!pathname) return null;
        return {
          pathname,
          contentType: text(material.contentType),
          title: text(material.title),
        };
      });
    },
    async listPublished() {
      return withScope({ type: "public-pitch" }, async (db) => {
        const rows = await db.pitch.findMany({ orderBy: { publishedAt: "desc" } });
        const names = await db.$queryRaw<Array<{ slug: string; display_name: string | null }>>`
          SELECT p.slug, up.display_name
          FROM pitches p
          LEFT JOIN user_profiles up ON up.user_id = p.owner_user_id
          WHERE p.status = 'published'
        `;
        const bySlug = new Map(names.map((row) => [row.slug, row.display_name ?? ""]));
        return rows.flatMap((row) => {
          const slug = text(row.slug);
          if (!slug) {
            return [];
          }
          return [{ title: text(row.title), slug, authorName: bySlug.get(slug) ?? "" }];
        });
      });
    },
  };
}
