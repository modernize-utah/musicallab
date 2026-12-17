import { io } from "next/cache";
import { applyScope, type ScopeMode } from "@/server/tenancy/apply-scope";
import { getPrisma } from "@/server/db/client";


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
  organization: ModelDelegate;
  roleAssignment: ModelDelegate;
  pitch: ModelDelegate;
  pitchMaterial: ModelDelegate;
  pitchRating: ModelDelegate;
  staffDecision: ModelDelegate;
  staffDecisionEvent: ModelDelegate;
  labProject: ModelDelegate;
  labProjectRole: ModelDelegate;
  labProjectInvite: ModelDelegate;
  labCredit: ModelDelegate;
  labCharacter: ModelDelegate;
  labEnsemble: ModelDelegate;
  labLocation: ModelDelegate;
  labAct: ModelDelegate;
  labScene: ModelDelegate;
  labContent: ModelDelegate;
  labSceneLocation: ModelDelegate;
  labSceneCharacter: ModelDelegate;
  labSceneEnsemble: ModelDelegate;
  labSong: ModelDelegate;
  labSongCharacter: ModelDelegate;
  labSongEnsemble: ModelDelegate;
  labNote: ModelDelegate;
  labAsset: ModelDelegate;
  labProjectVersion: ModelDelegate;
  labSceneRevision: ModelDelegate;
  labSongRevision: ModelDelegate;
  labSnapAct: ModelDelegate;
  labSnapScene: ModelDelegate;
  labSnapContent: ModelDelegate;
  labSnapSong: ModelDelegate;
  labSnapCharacter: ModelDelegate;
  labSnapEnsemble: ModelDelegate;
  labSnapLocation: ModelDelegate;
  labSnapCredit: ModelDelegate;
  labSnapNote: ModelDelegate;
  labSnapAsset: ModelDelegate;
  labSnapSceneCharacter: ModelDelegate;
  labSnapSceneEnsemble: ModelDelegate;
  labSnapSceneLocation: ModelDelegate;
  labSnapSongCharacter: ModelDelegate;
  labSnapSongEnsemble: ModelDelegate;
  labSkillProfile: ModelDelegate;
  labPlan: ModelDelegate;
  labNeed: ModelDelegate;
  labMilestone: ModelDelegate;
  labCampaign: ModelDelegate;
  labPackage: ModelDelegate;
  labPackagePerk: ModelDelegate;
  labContribution: ModelDelegate;
  labDemoPackage: ModelDelegate;
  labBetaPackage: ModelDelegate;
  labTerms: ModelDelegate;
  labVettingRound: ModelDelegate;
  labVettingRule: ModelDelegate;
  labVettingReview: ModelDelegate;
  labVettingApproval: ModelDelegate;
  labLicense: ModelDelegate;
  labFeedbackRequirement: ModelDelegate;
  labFeedbackPacket: ModelDelegate;
  labChangeMark: ModelDelegate;
  labChangeConfirmation: ModelDelegate;
  prodAct: ModelDelegate;
  prodScene: ModelDelegate;
  prodContent: ModelDelegate;
  prodSong: ModelDelegate;
  prodCharacter: ModelDelegate;
  prodEnsemble: ModelDelegate;
  prodLocation: ModelDelegate;
  prodCredit: ModelDelegate;
  prodNote: ModelDelegate;
  prodAsset: ModelDelegate;
  prodSceneCharacter: ModelDelegate;
  prodSceneEnsemble: ModelDelegate;
  prodSceneLocation: ModelDelegate;
  prodSongCharacter: ModelDelegate;
  prodSongEnsemble: ModelDelegate;
  prodScriptOrder: ModelDelegate;
  prodAssignment: ModelDelegate;
  prodInvite: ModelDelegate;
  prodRelationship: ModelDelegate;
  minorPolicy: ModelDelegate;
  profileMedia: ModelDelegate;
  prodAudition: ModelDelegate;
  prodAuditionQuestion: ModelDelegate;
  prodApplication: ModelDelegate;
  prodApplicationAnswer: ModelDelegate;
  prodAuditionNote: ModelDelegate;
  prodCast: ModelDelegate;
  prodPlacement: ModelDelegate;
  prodEvent: ModelDelegate;
  prodCalendarToken: ModelDelegate;
  prodAnnouncement: ModelDelegate;
  prodNotice: ModelDelegate;
  prodReminderPref: ModelDelegate;
  prodReminderSend: ModelDelegate;
  prodChannel: ModelDelegate;
  prodChannelMember: ModelDelegate;
  prodChatMessage: ModelDelegate;
  prodOffer: ModelDelegate;
  prodReferralCode: ModelDelegate;
  prodDiscountCode: ModelDelegate;
  prodOrder: ModelDelegate;
  prodTicket: ModelDelegate;
  prodChart: ModelDelegate;
  prodSeat: ModelDelegate;
  paymentEvent: ModelDelegate;
  prodSponsor: ModelDelegate;
  prodProgram: ModelDelegate;
  $queryRaw: <T = unknown>(query: TemplateStringsArray, ...values: unknown[]) => Promise<T>;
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
  if (mode.type === "calendar") {
    await tx.$executeRaw`SELECT set_config('app.calendar_token_hash', ${mode.tokenHash}, true)`;
    return;
  }
  if (mode.type === "check-in") {
    await tx.$executeRaw`SELECT set_config('app.check_in_token_hash', ${mode.tokenHash}, true)`;
    return;
  }
  if (mode.type === "payment") {
    await tx.$executeRaw`SELECT set_config('app.payment_local_id', ${mode.key === "id" ? mode.value : ""}, true)`;
    await tx.$executeRaw`SELECT set_config('app.zeffy_reference', ${mode.key === "reference" ? mode.value : ""}, true)`;
    return;
  }
  if (mode.type === "program") {
    await tx.$executeRaw`SELECT set_config('app.program_token', ${mode.token}, true)`;
    return;
  }
  if (mode.type === "user") {
    await tx.$executeRaw`SELECT set_config('app.user_id', ${mode.userId}, true)`;
    if (mode.email) {
      await tx.$executeRaw`SELECT set_config('app.user_email', ${mode.email}, true)`;
    }
    return;
  }
  if (mode.type === "public-platform") {
    await tx.$executeRaw`SELECT set_config('app.public_platform', ${"1"}, true)`;
    return;
  }
  if (mode.type === "public-pitch") {
    await tx.$executeRaw`SELECT set_config('app.public_pitch', ${"1"}, true)`;
    return;
  }
  if (mode.type === "public-campaign") {
    await tx.$executeRaw`SELECT set_config('app.public_campaign', ${"1"}, true)`;
    return;
  }
  if (mode.type === "public-catalog") {
    await tx.$executeRaw`SELECT set_config('app.public_catalog', ${"1"}, true)`;
    return;
  }
  if (mode.type === "invite") {
    await tx.$executeRaw`SELECT set_config('app.invite_hash', ${mode.tokenHash}, true)`;
    return;
  }
  await tx.$executeRaw`SELECT set_config('app.asset_id', ${mode.assetId}, true)`;
}

export async function withScope<T>(
  mode: ScopeMode,
  run: (db: ScopedClient) => Promise<T>,
  options?: { maxWait?: number; timeout?: number },
): Promise<T> {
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
  }, options);
}
