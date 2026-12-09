import { randomBytes } from "node:crypto";
import { CREDIT_KINDS, type CreditKind } from "@/lib/script";
import type { Actor } from "@/server/auth/actor";
import type { ScriptGate } from "@/server/script/access";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export type Credit = {
  id: string;
  projectId: string;
  kind: CreditKind;
  name: string;
  userId: string | null;
  detail: string;
  position: number;
};

export type CreditRepository = {
  list(projectId: string): Promise<Credit[]>;
  find(id: string): Promise<Credit | null>;
  create(credit: Credit): Promise<void>;
  update(credit: Credit): Promise<void>;
  remove(id: string): Promise<void>;
};

export type CreditInput = {
  kind?: string;
  name?: string;
  userId?: string | null;
  detail?: string;
  position?: number;
};

export type CreditService = {
  list(actor: Actor, projectId: string): Promise<Credit[] | null>;
  create(actor: Actor, projectId: string, input: CreditInput): Promise<Credit | null>;
  update(actor: Actor, projectId: string, creditId: string, input: CreditInput): Promise<Credit | null>;
  remove(actor: Actor, projectId: string, creditId: string): Promise<Credit | null>;
};

function createId() {
  return `credit_${randomBytes(12).toString("base64url")}`;
}

function kindOf(value: string | undefined, current?: CreditKind): CreditKind {
  const kind = value ?? current;
  if (!kind || !CREDIT_KINDS.includes(kind as CreditKind)) {
    throw new ValidationError("Choose a credit kind");
  }
  return kind as CreditKind;
}

function nameOf(value: string | undefined, current?: string) {
  const name = (value ?? current ?? "").trim();
  if (!name) {
    throw new ValidationError("Enter a name");
  }
  return name;
}

async function writable(gate: ScriptGate, actor: Actor, projectId: string) {
  const access = await gate.open(actor, projectId);
  if (!access) {
    return null;
  }
  if (access !== "write") {
    throw new TenantScopeError("You cannot change this project");
  }
  return access;
}

export function createCreditService(repository: CreditRepository, gate: ScriptGate): CreditService {
  return {
    async list(actor, projectId) {
      const access = await gate.open(actor, projectId);
      if (!access) {
        return null;
      }
      const rows = await repository.list(projectId);
      return rows.sort((left, right) => left.position - right.position || left.name.localeCompare(right.name));
    },
    async create(actor, projectId, input) {
      if (!(await writable(gate, actor, projectId))) {
        return null;
      }
      const rows = await repository.list(projectId);
      const credit: Credit = {
        id: createId(),
        projectId,
        kind: kindOf(input.kind),
        name: nameOf(input.name),
        userId: input.userId?.trim() || null,
        detail: input.detail ?? "",
        position: typeof input.position === "number" ? input.position : rows.reduce((max, row) => Math.max(max, row.position), 0) + 1,
      };
      await repository.create(credit);
      return credit;
    },
    async update(actor, projectId, creditId, input) {
      if (!(await writable(gate, actor, projectId))) {
        return null;
      }
      const current = await repository.find(creditId);
      if (!current || current.projectId !== projectId) {
        return null;
      }
      const next: Credit = {
        ...current,
        kind: kindOf(input.kind, current.kind),
        name: nameOf(input.name, current.name),
        userId: input.userId === undefined ? current.userId : input.userId?.trim() || null,
        detail: input.detail ?? current.detail,
        position: typeof input.position === "number" ? input.position : current.position,
      };
      await repository.update(next);
      return next;
    },
    async remove(actor, projectId, creditId) {
      if (!(await writable(gate, actor, projectId))) {
        return null;
      }
      const current = await repository.find(creditId);
      if (!current || current.projectId !== projectId) {
        return null;
      }
      await repository.remove(creditId);
      return current;
    },
  };
}
