import { randomBytes } from "node:crypto";
import { io } from "next/cache";
import { applyScope, type ScopeMode } from "@/server/tenancy/apply-scope";
import { getPrisma } from "@/server/db/client";

export function createId(prefix: string): string {
  return `${prefix}_${randomBytes(12).toString("base64url")}`;
}

type Row = {
  id: string;
  tenantId: string;
  slug: string;
  name: string;
  brandPrimary: string;
  brandPrimaryForeground: string;
  logoUrl: string | null;
  radius: string;
  title: string;
  body: string;
  createdAt: Date;
  hash: string;
  [key: string]: string | number | boolean | Date | null | object | undefined;
};

export type ScopedClient = {
  $executeRaw: (query: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>;
  tenant: {
    findFirst: (args?: object) => Promise<Row | null>;
    create: (args: { data: Record<string, unknown> }) => Promise<Row>;
    updateMany: (args: { where?: object; data: Record<string, unknown> }) => Promise<unknown>;
  };
  note: {
    findMany: (args?: object) => Promise<Row[]>;
    create: (args: { data: Record<string, unknown> }) => Promise<Row>;
  };
  apiKey: {
    findFirst: (args?: object) => Promise<Row | null>;
    create: (args: { data: Record<string, unknown> }) => Promise<unknown>;
  };
  membership: {
    findFirst: (args?: object) => Promise<Row | null>;
    findMany: (args?: object) => Promise<Row[]>;
    create: (args: { data: Record<string, unknown> }) => Promise<unknown>;
    updateMany: (args: { where?: object; data: Record<string, unknown> }) => Promise<unknown>;
    deleteMany: (args: { where: object }) => Promise<unknown>;
  };
  fileAsset: {
    create: (args: { data: Record<string, unknown> }) => Promise<unknown>;
    findFirst: (args?: object) => Promise<Row | null>;
    findMany: (args?: object) => Promise<Row[]>;
    updateMany: (args: { where?: object; data: Record<string, unknown> }) => Promise<unknown>;
  };
  userProfile: ModelDelegate;
  guardianLink: ModelDelegate;
  organization: ModelDelegate;
  roleAssignment: ModelDelegate;
  communityInvite: ModelDelegate;
  project: ModelDelegate;
  projectMembership: ModelDelegate;
  projectLink: ModelDelegate;
  projectPage: ModelDelegate;
  projectEvent: ModelDelegate;
  projectNeed: ModelDelegate;
  needEvent: ModelDelegate;
  pageNeed: ModelDelegate;
  volunteerProposal: ModelDelegate;
  proposalAvailability: ModelDelegate;
  projectMessage: ModelDelegate;
  messageRecipient: ModelDelegate;
};

type ModelDelegate = {
  findFirst: (args?: object) => Promise<Record<string, unknown> | null>;
  findMany: (args?: object) => Promise<Array<Record<string, unknown>>>;
  create: (args: { data: Record<string, unknown> }) => Promise<Record<string, unknown>>;
  updateMany: (args: { where?: object; data: Record<string, unknown> }) => Promise<unknown>;
  deleteMany: (args: { where: object }) => Promise<unknown>;
};

async function applySessionSettings(tx: ScopedClient, mode: ScopeMode) {
  if (mode.type === "tenant" || mode.type === "provision") {
    await tx.$executeRaw`SELECT set_config('app.tenant_id', ${mode.tenantId}, true)`;
    return;
  }
  if (mode.type === "slug") {
    await tx.$executeRaw`SELECT set_config('app.tenant_slug', ${mode.slug}, true)`;
    return;
  }
  if (mode.type === "api-key") {
    await tx.$executeRaw`SELECT set_config('app.api_key_hash', ${mode.hash}, true)`;
    return;
  }
  if (mode.type === "user") {
    await tx.$executeRaw`SELECT set_config('app.user_id', ${mode.userId}, true)`;
    if (mode.email) {
      await tx.$executeRaw`SELECT set_config('app.user_email', ${mode.email}, true)`;
    }
    return;
  }
  if (mode.type === "public-listed") {
    await tx.$executeRaw`SELECT set_config('app.public_access', ${"listed"}, true)`;
    return;
  }
  if (mode.type === "public-token") {
    await tx.$executeRaw`SELECT set_config('app.public_token', ${mode.token}, true)`;
    return;
  }
  if (mode.type === "public-project") {
    await tx.$executeRaw`SELECT set_config('app.public_project_id', ${mode.projectId}, true)`;
    if (mode.access === "listed") {
      await tx.$executeRaw`SELECT set_config('app.public_access', ${"listed"}, true)`;
    } else {
      await tx.$executeRaw`SELECT set_config('app.public_token', ${mode.access.token}, true)`;
    }
    return;
  }
  if (mode.type === "public-platform") {
    await tx.$executeRaw`SELECT set_config('app.public_platform', ${"1"}, true)`;
    return;
  }
  if (mode.type === "invite") {
    await tx.$executeRaw`SELECT set_config('app.invite_hash', ${mode.tokenHash}, true)`;
    return;
  }
  await tx.$executeRaw`SELECT set_config('app.asset_id', ${mode.assetId}, true)`;
}

export async function withScope<T>(mode: ScopeMode, run: (db: ScopedClient) => Promise<T>): Promise<T> {
  const prisma = getPrisma().$extends({
    query: {
      $allModels: {
        async $allOperations({
          model,
          operation,
          args,
          query,
        }: {
          model: string;
          operation: string;
          args: unknown;
          query: (args: unknown) => Promise<unknown>;
        }) {
          return query(applyScope(mode, model, operation, (args ?? {}) as never));
        },
      },
    },
  });

  await io();
  return prisma.$transaction(async (tx) => {
    const db = tx as unknown as ScopedClient;
    await applySessionSettings(db, mode);
    return run(db);
  });
}
