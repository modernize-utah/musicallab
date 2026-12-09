import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { withScope } from "@/server/db/scoped";
import type {
  CatalogProject,
  CatalogRepository,
  CatalogVersion,
  TermsKind,
  TermsRecord,
} from "@/server/catalog/catalog-service";

const platform = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };
const catalog = { type: "public-catalog" as const };

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function number(value: unknown) {
  return typeof value === "number" ? value : 0;
}

function numberOrNull(value: unknown) {
  return typeof value === "number" ? value : null;
}

function kind(value: unknown): TermsKind | null {
  return value === "beta" || value === "final" ? value : null;
}

function termsOf(row: Record<string, unknown>): TermsRecord | null {
  const termsKind = kind(row.kind);
  if (!termsKind) return null;
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    versionId: text(row.versionId),
    kind: termsKind,
    licensePriceCents: number(row.licensePriceCents),
    restrictions: text(row.restrictions),
    minProductions: numberOrNull(row.minProductions),
    maxProductions: numberOrNull(row.maxProductions),
    ownerConfirmed: row.ownerConfirmed === true,
    pmConfirmed: row.pmConfirmed === true,
  };
}

function versionOf(row: Record<string, unknown>, label = ""): CatalogVersion {
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    number: number(row.number),
    label: label || text(row.label),
  };
}

export function catalogRepository(): CatalogRepository {
  return {
    async version(versionId) {
      return withScope(platform, async (db) => {
        const row = await db.labProjectVersion.findFirst({ where: { id: versionId } });
        return row ? versionOf(row) : null;
      });
    },
    async project(projectId) {
      return withScope(platform, async (db) => {
        const row = await db.labProject.findFirst({ where: { id: projectId } });
        if (!row) return null;
        const pitch = await db.pitch.findFirst({ where: { id: text(row.pitchId) } });
        return {
          id: text(row.id),
          slug: text(row.slug),
          title: text(row.title),
          catalogStatus: text(row.catalogStatus),
          publicAvailable: row.publicAvailable === true,
          premise: text(pitch?.premise),
        } satisfies CatalogProject;
      });
    },
    async termsForVersion(versionId) {
      return withScope(platform, async (db) => {
        const row = await db.labTerms.findFirst({ where: { versionId } });
        return row ? termsOf(row) : null;
      });
    },
    async termsById(termsId) {
      return withScope(platform, async (db) => {
        const row = await db.labTerms.findFirst({ where: { id: termsId } });
        return row ? termsOf(row) : null;
      });
    },
    async versionsForProject(projectId) {
      return withScope(platform, async (db) => {
        const rows = await db.labProjectVersion.findMany({ where: { projectId } });
        return rows.map((row) => versionOf(row));
      });
    },
    async termsForProject(projectId) {
      return withScope(platform, async (db) => {
        const rows = await db.labTerms.findMany({ where: { projectId } });
        return rows.map(termsOf).filter((row): row is TermsRecord => row !== null);
      });
    },
    async writeTerms(row) {
      await withScope(platform, async (db) => {
        const existing = await db.labTerms.findFirst({ where: { versionId: row.versionId } });
        const data = {
          kind: row.kind,
          licensePriceCents: row.licensePriceCents,
          restrictions: row.restrictions,
          minProductions: row.minProductions,
          maxProductions: row.maxProductions,
          ownerConfirmed: false,
          pmConfirmed: false,
        };
        if (!existing) {
          await db.labTerms.create({
            data: { id: row.id, tenantId: PLATFORM_TENANT_ID, projectId: row.projectId, versionId: row.versionId, ...data },
          });
          return;
        }
        await db.labTerms.updateMany({ where: { id: text(existing.id) }, data });
      });
    },
    async writeFlags(termsId, flags) {
      await withScope(platform, async (db) => {
        await db.labTerms.updateMany({ where: { id: termsId }, data: flags });
      });
    },
    async writePublic(projectId, publicAvailable) {
      await withScope(platform, async (db) => {
        await db.labProject.updateMany({ where: { id: projectId }, data: { publicAvailable } });
      });
    },
    async catalog() {
      return withScope(catalog, async (db) => {
        const projects = await db.labProject.findMany();
        const versions = await db.labProjectVersion.findMany();
        const terms = await db.labTerms.findMany();
        const pitches = await db.pitch.findMany();
        const premise = new Map(pitches.map((pitch) => [text(pitch.id), text(pitch.premise)]));
        return {
          projects: projects.map((row) => ({
            id: text(row.id),
            slug: text(row.slug),
            title: text(row.title),
            catalogStatus: text(row.catalogStatus),
            publicAvailable: row.publicAvailable === true,
            premise: premise.get(text(row.pitchId)) ?? "",
          })),
          versions: versions.map((row) => versionOf(row)),
          terms: terms
            .map((row) =>
              termsOf({
                ...row,
                ownerConfirmed: "ownerConfirmed" in row ? row.ownerConfirmed : true,
                pmConfirmed: "pmConfirmed" in row ? row.pmConfirmed : true,
              }),
            )
            .filter((row): row is TermsRecord => row !== null),
        };
      });
    },
  };
}
