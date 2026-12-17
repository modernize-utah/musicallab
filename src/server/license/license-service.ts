import { randomBytes } from "node:crypto";
import { slugify } from "@/lib/slug";
import { interpolateScript } from "@/lib/script-text";
import type { Actor } from "@/server/auth/actor";
import type { Head } from "@/server/script/version-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";
import { createId } from "@/server/ids";

export type LicenseStatus = "accepted" | "awaiting_payment" | "void";

export type LicenseRecord = {
  id: string;
  producerTenantId: string;
  projectId: string;
  versionId: string;
  termsId: string;
  acceptedBy: string;
  amountCents: number;
  status: LicenseStatus;
  title: string;
  companyName: string;
};

export type ListedShow = {
  projectId: string;
  versionId: string;
  termsId: string;
  title: string;
  catalogStatus: "beta" | "final";
  kind: "beta" | "final";
  publicAvailable: boolean;
  ownerConfirmed: boolean;
  pmConfirmed: boolean;
  licensePriceCents: number;
  maxProductions: number | null;
};

export type ProductionLine = { rendered: string };
export type ProductionScript = {
  licenseId: string;
  title: string;
  characters: Array<{ sourceId: string; name: string }>;
  acts: Array<{ title: string; scenes: Array<{ id: string; title: string; lines: ProductionLine[] }> }>;
  assets: Array<{ id: string; pathname: string; contentType: string }>;
  songs?: Array<{ id: string; title: string }>;
};

export type LicenseRepository = {
  show(slug: string): Promise<ListedShow | null>;
  countLicenses(versionId: string): Promise<number>;
  snap(versionId: string): Promise<Head | null>;
  membership(tenantId: string, userId: string): Promise<{ role: string } | null>;
  tenantKind(tenantId: string): Promise<"platform" | "producer" | null>;
  createProducer(input: { id: string; slug: string; name: string; ownerId: string }): Promise<void>;
  setActiveTenant(userId: string, tenantId: string): Promise<void>;
  save(license: LicenseRecord, snap: Head | null): Promise<void>;
  license(id: string): Promise<LicenseRecord | null>;
  licensesFor(producerTenantId: string): Promise<LicenseRecord[]>;
  production(licenseId: string, producerTenantId: string): Promise<ProductionScript | null>;
  markVoid(id: string): Promise<void>;
};

export type LicenseService = {
  accept(actor: Actor, input: { slug: string; companyName?: string; producerTenantId?: string | null }): Promise<LicenseRecord | null>;
  list(actor: Actor): Promise<LicenseRecord[]>;
  getProduction(actor: Actor, licenseId: string): Promise<ProductionScript | null>;
  readAsset(actor: Actor, licenseId: string, assetId: string): Promise<{ pathname: string; contentType: string } | null>;
  updateScene(actor: Actor, licenseId: string, title: string): Promise<never>;
  voidLicense(actor: Actor, licenseId: string): Promise<LicenseRecord | null>;
  switchTenant(actor: Actor, tenantId: string): Promise<void>;
};

function companySlug(name: string) {
  const base = slugify(name).slice(0, 40).replace(/-+$/g, "") || "company";
  return `${base}-${randomBytes(3).toString("hex")}`;
}

export function renderProduction(licenseId: string, title: string, head: Head): ProductionScript {
  const names = {
    characters: Object.fromEntries(head.characters.map((row) => [row.id, row.name])),
    ensembles: Object.fromEntries(head.ensembles.map((row) => [row.id, row.name])),
  };
  return {
    licenseId,
    title,
    characters: head.characters.map((row) => ({ sourceId: row.id, name: row.name })),
    acts: [...head.acts]
      .sort((left, right) => left.position - right.position)
      .map((act) => ({
        title: act.title,
        scenes: head.scenes
          .filter((scene) => scene.actId === act.id)
          .sort((left, right) => left.position - right.position)
          .map((scene) => ({
            id: scene.id,
            title: scene.title,
            lines: head.contents
              .filter((line) => line.sceneId === scene.id)
              .sort((left, right) => left.position - right.position)
              .map((line) => ({ rendered: interpolateScript(line.body, names) })),
          })),
      })),
    assets: head.assets.map((asset) => ({ id: asset.id, pathname: asset.pathname, contentType: asset.contentType })),
  };
}

export function createLicenseService(
  repository: LicenseRepository,
  ensureMember: (actor: Actor) => Promise<unknown>,
  isStaff: (actor: Actor) => Promise<boolean>,
): LicenseService {
  async function allowed(actor: Actor, license: LicenseRecord) {
    if (await isStaff(actor)) return true;
    if (!actor.userId || !actor.tenantId || actor.tenantId !== license.producerTenantId) return false;
    const membership = await repository.membership(license.producerTenantId, actor.userId);
    return Boolean(membership);
  }

  return {
    async accept(actor, input) {
      if (!actor.userId) throw new ValidationError("Sign in is required");
      await ensureMember(actor);
      const show = await repository.show(input.slug);
      if (!show || !show.publicAvailable || !show.ownerConfirmed || !show.pmConfirmed || show.kind !== show.catalogStatus) {
        return null;
      }
      const companyName = (input.companyName ?? "").trim();
      if (!companyName) throw new ValidationError("Name the company");
      const count = await repository.countLicenses(show.versionId);
      if (show.kind === "beta" && show.maxProductions !== null && count >= show.maxProductions) {
        throw new ValidationError("This beta has reached its maximum number of productions");
      }
      let producerTenantId = input.producerTenantId ?? null;
      if (!producerTenantId && actor.tenantId) {
        const kind = await repository.tenantKind(actor.tenantId);
        const membership = await repository.membership(actor.tenantId, actor.userId);
        if (kind === "producer" && membership?.role === "owner") producerTenantId = actor.tenantId;
      }
      if (producerTenantId) {
        const kind = await repository.tenantKind(producerTenantId);
        const membership = await repository.membership(producerTenantId, actor.userId);
        if (kind !== "producer" || membership?.role !== "owner") {
          throw new TenantScopeError("You cannot license into that company");
        }
      } else {
        producerTenantId = createId("tenant");
        await repository.createProducer({
          id: producerTenantId,
          slug: companySlug(companyName),
          name: companyName,
          ownerId: actor.userId,
        });
      }
      const amountCents = show.kind === "beta" ? 0 : show.licensePriceCents;
      const status: LicenseStatus = show.kind === "final" && amountCents > 0 ? "awaiting_payment" : "accepted";
      const snap = status === "accepted" ? await repository.snap(show.versionId) : null;
      if (status === "accepted" && !snap) throw new ValidationError("That version has no snapshot");
      const license: LicenseRecord = {
        id: createId("lic"),
        producerTenantId,
        projectId: show.projectId,
        versionId: show.versionId,
        termsId: show.termsId,
        acceptedBy: actor.userId,
        amountCents,
        status,
        title: show.title,
        companyName,
      };
      await repository.save(license, snap);
      await repository.setActiveTenant(actor.userId, producerTenantId);
      return license;
    },
    async list(actor) {
      if (!actor.userId || !actor.tenantId) return [];
      const membership = await repository.membership(actor.tenantId, actor.userId);
      if (!membership) return [];
      if ((await repository.tenantKind(actor.tenantId)) !== "producer") return [];
      return repository.licensesFor(actor.tenantId);
    },
    async getProduction(actor, licenseId) {
      const license = await repository.license(licenseId);
      if (!license || license.status !== "accepted") return null;
      if (!(await allowed(actor, license))) return null;
      return repository.production(licenseId, license.producerTenantId);
    },
    async readAsset(actor, licenseId, assetId) {
      const script = await this.getProduction(actor, licenseId);
      return script?.assets.find((asset) => asset.id === assetId) ?? null;
    },
    async updateScene() {
      throw new ValidationError("A licensed script cannot be changed");
    },
    async voidLicense(actor, licenseId) {
      if (!(await isStaff(actor))) throw new TenantScopeError("staff required");
      const license = await repository.license(licenseId);
      if (!license) return null;
      await repository.markVoid(licenseId);
      return { ...license, status: "void" };
    },
    async switchTenant(actor, tenantId) {
      if (!actor.userId) throw new ValidationError("Sign in is required");
      const membership = await repository.membership(tenantId, actor.userId);
      if (!membership) throw new TenantScopeError("You are not a member of that tenant");
      await repository.setActiveTenant(actor.userId, tenantId);
    },
  };
}
