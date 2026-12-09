import { withScope } from "@/server/db/scoped";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import type { Credit, CreditRepository } from "@/server/script/credit-service";
import type { CompanyRepository, NamedRepository, NamedRow } from "@/server/script/company-service";
import type { CreditKind } from "@/lib/script";
import { CREDIT_KINDS } from "@/lib/script";

const scope = { type: "tenant" as const, tenantId: PLATFORM_TENANT_ID };

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function kindOf(value: unknown): CreditKind {
  return CREDIT_KINDS.includes(value as CreditKind) ? (value as CreditKind) : "other";
}

function creditOf(row: Record<string, unknown>): Credit {
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    kind: kindOf(row.kind),
    name: text(row.name),
    userId: text(row.userId) || null,
    detail: text(row.detail),
    position: typeof row.position === "number" ? row.position : 0,
  };
}

function namedOf(row: Record<string, unknown>): NamedRow {
  return {
    id: text(row.id),
    projectId: text(row.projectId),
    name: text(row.name),
    description: text(row.description),
  };
}

function named(model: "labCharacter" | "labEnsemble" | "labLocation"): NamedRepository {
  return {
    async list(projectId) {
      const rows = await withScope(scope, async (db) => db[model].findMany({ where: { projectId } }));
      return rows.map(namedOf);
    },
    async find(id) {
      const row = await withScope(scope, async (db) => db[model].findFirst({ where: { id } }));
      return row ? namedOf(row) : null;
    },
    async create(row) {
      await withScope(scope, async (db) => {
        await db[model].create({
          data: {
            id: row.id,
            tenantId: PLATFORM_TENANT_ID,
            projectId: row.projectId,
            name: row.name,
            description: row.description,
          },
        });
      });
    },
    async update(row) {
      await withScope(scope, async (db) => {
        await db[model].updateMany({
          where: { id: row.id },
          data: { name: row.name, description: row.description },
        });
      });
    },
    async remove(id) {
      await withScope(scope, async (db) => {
        await db[model].deleteMany({ where: { id } });
      });
    },
  };
}

export function creditRepository(): CreditRepository {
  return {
    async list(projectId) {
      const rows = await withScope(scope, async (db) => db.labCredit.findMany({ where: { projectId } }));
      return rows.map(creditOf);
    },
    async find(id) {
      const row = await withScope(scope, async (db) => db.labCredit.findFirst({ where: { id } }));
      return row ? creditOf(row) : null;
    },
    async create(credit) {
      await withScope(scope, async (db) => {
        await db.labCredit.create({
          data: {
            id: credit.id,
            tenantId: PLATFORM_TENANT_ID,
            projectId: credit.projectId,
            kind: credit.kind,
            name: credit.name,
            userId: credit.userId,
            detail: credit.detail,
            position: credit.position,
          },
        });
      });
    },
    async update(credit) {
      await withScope(scope, async (db) => {
        await db.labCredit.updateMany({
          where: { id: credit.id },
          data: {
            kind: credit.kind,
            name: credit.name,
            userId: credit.userId,
            detail: credit.detail,
            position: credit.position,
          },
        });
      });
    },
    async remove(id) {
      await withScope(scope, async (db) => {
        await db.labCredit.deleteMany({ where: { id } });
      });
    },
  };
}

export function companyRepository(): CompanyRepository {
  return {
    characters: named("labCharacter"),
    ensembles: named("labEnsemble"),
    locations: named("labLocation"),
  };
}
