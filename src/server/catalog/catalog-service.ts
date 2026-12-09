import type { Actor } from "@/server/auth/actor";
import { createId } from "@/server/db/scoped";
import type { LabRole } from "@/lib/lab-project";
import type { ScriptGate } from "@/server/script/access";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export type TermsKind = "beta" | "final";

export type TermsRecord = {
  id: string;
  projectId: string;
  versionId: string;
  kind: TermsKind;
  licensePriceCents: number;
  restrictions: string;
  minProductions: number | null;
  maxProductions: number | null;
  ownerConfirmed: boolean;
  pmConfirmed: boolean;
};

export type CatalogProject = {
  id: string;
  slug: string;
  title: string;
  catalogStatus: string;
  publicAvailable: boolean;
  premise: string;
};

export type CatalogVersion = {
  id: string;
  projectId: string;
  number: number;
  label: string;
};

export type CatalogCard = {
  slug: string;
  title: string;
  catalogStatus: "beta" | "final";
  premise: string;
  kind: TermsKind;
  licensePriceCents: number;
  restrictions: string;
  versionId: string;
};

export type TermsDesk = {
  publicAvailable: boolean;
  catalogStatus: string;
  slug: string;
  confirmAs: "owner" | "project_manager" | "both" | null;
  versions: CatalogVersion[];
  terms: TermsRecord[];
};

export type CatalogRepository = {
  version(versionId: string): Promise<CatalogVersion | null>;
  project(projectId: string): Promise<CatalogProject | null>;
  termsForVersion(versionId: string): Promise<TermsRecord | null>;
  termsById(termsId: string): Promise<TermsRecord | null>;
  versionsForProject(projectId: string): Promise<CatalogVersion[]>;
  termsForProject(projectId: string): Promise<TermsRecord[]>;
  writeTerms(row: TermsRecord): Promise<void>;
  writeFlags(termsId: string, flags: { ownerConfirmed: boolean; pmConfirmed: boolean }): Promise<void>;
  writePublic(projectId: string, publicAvailable: boolean): Promise<void>;
  catalog(): Promise<{ projects: CatalogProject[]; versions: CatalogVersion[]; terms: TermsRecord[] }>;
};

export type TermsInput = {
  kind?: string;
  licensePriceCents?: number;
  restrictions?: string;
  minProductions?: number | null;
  maxProductions?: number | null;
};

export type CatalogService = {
  saveTerms(actor: Actor, projectId: string, versionId: string, input: TermsInput): Promise<TermsRecord | null>;
  confirmTerms(actor: Actor, projectId: string, termsId: string): Promise<TermsRecord | null>;
  setPublic(actor: Actor, projectId: string, publicAvailable: boolean): Promise<{ publicAvailable: boolean } | null>;
  desk(actor: Actor, projectId: string): Promise<TermsDesk | null>;
  listCatalog(): Promise<CatalogCard[]>;
  getCatalog(slug: string): Promise<CatalogCard | null>;
};

function kindOf(value: string | undefined): TermsKind {
  if (value === "beta" || value === "final") return value;
  throw new ValidationError("Choose beta or final");
}

function priceOf(kind: TermsKind, value: number | undefined) {
  if (kind === "beta") return 0;
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new ValidationError("Name a license price in cents");
  }
  if (value < 0) {
    throw new ValidationError("The license price cannot be negative");
  }
  return value;
}

function productionsOf(kind: TermsKind, min: number | null | undefined, max: number | null | undefined) {
  if (kind === "final") return { minProductions: null, maxProductions: null };
  if (typeof min !== "number" || !Number.isInteger(min) || typeof max !== "number" || !Number.isInteger(max)) {
    throw new ValidationError("Name the minimum and maximum number of productions");
  }
  if (min < 0) {
    throw new ValidationError("Minimum productions cannot be negative");
  }
  if (max < 1) {
    throw new ValidationError("Maximum productions must be at least 1");
  }
  if (max < min) {
    throw new ValidationError("Maximum productions must be at least the minimum");
  }
  return { minProductions: min, maxProductions: max };
}

export function catalogCards(snapshot: {
  projects: CatalogProject[];
  versions: CatalogVersion[];
  terms: TermsRecord[];
}): CatalogCard[] {
  return snapshot.projects.flatMap((project) => {
    if (!project.publicAvailable) return [];
    if (project.catalogStatus !== "beta" && project.catalogStatus !== "final") return [];
    const latest = snapshot.versions
      .filter((version) => version.projectId === project.id)
      .sort((left, right) => right.number - left.number)[0];
    if (!latest) return [];
    const terms = snapshot.terms.find((row) => row.versionId === latest.id);
    if (!terms || !terms.ownerConfirmed || !terms.pmConfirmed || terms.kind !== project.catalogStatus) return [];
    return [
      {
        slug: project.slug,
        title: project.title,
        catalogStatus: project.catalogStatus,
        premise: project.premise,
        kind: terms.kind,
        licensePriceCents: terms.licensePriceCents,
        restrictions: terms.restrictions,
        versionId: latest.id,
      },
    ];
  });
}

export function createCatalogService(
  repository: CatalogRepository,
  gate: ScriptGate,
  rolesForUser: (userId: string) => Promise<Array<{ projectId: string; role: LabRole }>>,
): CatalogService {
  async function roles(actor: Actor, projectId: string) {
    if (!actor.userId) return [];
    return (await rolesForUser(actor.userId)).filter((role) => role.projectId === projectId).map((role) => role.role);
  }

  function confirmAs(roleNames: LabRole[]): TermsDesk["confirmAs"] {
    const owner = roleNames.includes("owner");
    const manager = roleNames.includes("project_manager");
    if (owner && manager) return "both";
    if (owner) return "owner";
    if (manager) return "project_manager";
    return null;
  }

  async function lead(actor: Actor, projectId: string) {
    const open = await gate.open(actor, projectId);
    if (!open) return null;
    const names = await roles(actor, projectId);
    if (!names.includes("owner") && !names.includes("project_manager")) {
      throw new TenantScopeError("You cannot change this project");
    }
    return names;
  }

  return {
    async saveTerms(actor, projectId, versionId, input) {
      const names = await lead(actor, projectId);
      if (!names) return null;
      const version = await repository.version(versionId);
      if (!version || version.projectId !== projectId) return null;
      const kind = kindOf(input.kind);
      const counts = productionsOf(kind, input.minProductions, input.maxProductions);
      const existing = await repository.termsForVersion(versionId);
      const row: TermsRecord = {
        id: existing?.id ?? createId("terms"),
        projectId,
        versionId,
        kind,
        licensePriceCents: priceOf(kind, input.licensePriceCents),
        restrictions: (input.restrictions ?? "").trim(),
        minProductions: counts.minProductions,
        maxProductions: counts.maxProductions,
        ownerConfirmed: false,
        pmConfirmed: false,
      };
      await repository.writeTerms(row);
      return row;
    },
    async confirmTerms(actor, projectId, termsId) {
      const names = await lead(actor, projectId);
      if (!names) return null;
      const terms = await repository.termsById(termsId);
      if (!terms || terms.projectId !== projectId) return null;
      const next = {
        ownerConfirmed: terms.ownerConfirmed || names.includes("owner"),
        pmConfirmed: terms.pmConfirmed || names.includes("project_manager"),
      };
      await repository.writeFlags(terms.id, next);
      return { ...terms, ...next };
    },
    async setPublic(actor, projectId, publicAvailable) {
      const names = await lead(actor, projectId);
      if (!names) return null;
      if (typeof publicAvailable !== "boolean") {
        throw new ValidationError("Choose whether the show is public");
      }
      await repository.writePublic(projectId, publicAvailable);
      return { publicAvailable };
    },
    async desk(actor, projectId) {
      const open = await gate.open(actor, projectId);
      if (!open) return null;
      const project = await repository.project(projectId);
      if (!project) return null;
      const names = await roles(actor, projectId);
      const [versions, terms] = await Promise.all([
        repository.versionsForProject(projectId),
        repository.termsForProject(projectId),
      ]);
      return {
        publicAvailable: project.publicAvailable,
        catalogStatus: project.catalogStatus,
        slug: project.slug,
        confirmAs: confirmAs(names),
        versions: versions.sort((left, right) => left.number - right.number),
        terms,
      };
    },
    async listCatalog() {
      return catalogCards(await repository.catalog());
    },
    async getCatalog(slug) {
      return catalogCards(await repository.catalog()).find((card) => card.slug === slug) ?? null;
    },
  };
}
