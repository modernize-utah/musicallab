import type { LabRole } from "@/lib/lab-project";
import { ruleMet, type VettingTargetType } from "@/lib/vetting";
import type { Actor } from "@/server/auth/actor";
import type { ScriptGate } from "@/server/script/access";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export type VettingRuleRecord = {
  id: string;
  roundId: string;
  targetType: VettingTargetType;
  songId: string | null;
  minReviews: number;
  minScore: number | null;
  requireComment: boolean;
};

export type VettingReviewRecord = {
  id: string;
  roundId: string;
  targetType: VettingTargetType;
  songId: string | null;
  userId: string;
  score: number | null;
  body: string;
};

export type VettingApprovalRecord = {
  id: string;
  roundId: string;
  targetType: VettingTargetType;
  songId: string | null;
  ownerApproved: boolean;
  pmApproved: boolean;
};

export type VettingRoundRecord = {
  id: string;
  projectId: string;
  versionId: string | null;
  audience: "public" | "project";
  status: "open" | "closed";
};

export type VettingSnapshot = {
  project: { id: string; slug: string; title: string; workflowPhase: string; catalogStatus: string } | null;
  songs: Array<{ id: string; title: string }>;
  rounds: VettingRoundRecord[];
  rules: VettingRuleRecord[];
  reviews: VettingReviewRecord[];
  approvals: VettingApprovalRecord[];
  lines: string[];
};

export type VettingRepository = {
  read(projectId: string): Promise<VettingSnapshot>;
  findBySlug(slug: string): Promise<string | null>;
  openRound(projectId: string, round: { versionId: string | null; audience: "public" | "project" }): Promise<VettingRoundRecord>;
  saveRule(rule: VettingRuleRecord): Promise<void>;
  saveReview(review: VettingReviewRecord): Promise<void>;
  saveApproval(approval: VettingApprovalRecord): Promise<void>;
  enterBetaPrep(projectId: string): Promise<void>;
};

export type VettingTarget = {
  targetType: VettingTargetType;
  songId: string | null;
  title: string;
  count: number;
  met: boolean;
  ownerApproved: boolean;
  pmApproved: boolean;
};

export type VettingStatus = {
  workflowPhase: string;
  catalogStatus: string;
  canManage: boolean;
  round: VettingRoundRecord | null;
  rules: VettingRuleRecord[];
  reviews: VettingReviewRecord[];
  targets: VettingTarget[];
  lines: string[];
};

export type PublicVetting = {
  title: string;
  audience: "public" | "project";
  lines: string[];
  targets: Array<Pick<VettingTarget, "targetType" | "songId" | "title" | "count" | "met">>;
};

export type VettingService = {
  status(actor: Actor, projectId: string): Promise<VettingStatus | null>;
  publicSummary(slug: string): Promise<PublicVetting | null>;
  startRound(actor: Actor, projectId: string, input: { audience?: string; snapshot?: boolean }): Promise<VettingStatus | null>;
  setRule(
    actor: Actor,
    projectId: string,
    input: { targetType?: string; songId?: string | null; minReviews?: number; minScore?: number | null; requireComment?: boolean },
  ): Promise<VettingStatus | null>;
  review(
    actor: Actor,
    projectId: string,
    input: { targetType?: string; songId?: string | null; score?: number | null; body?: string },
  ): Promise<VettingStatus | null>;
  approve(actor: Actor, projectId: string, input: { targetType?: string; songId?: string | null }): Promise<VettingStatus | null>;
  enterBetaPrep(actor: Actor, projectId: string): Promise<VettingStatus | null>;
  idForSlug(slug: string): Promise<string | null>;
};

function sameTarget(left: { targetType: string; songId: string | null }, right: { targetType: string; songId: string | null }) {
  return left.targetType === right.targetType && left.songId === right.songId;
}

function openRound(snapshot: VettingSnapshot) {
  return snapshot.rounds.find((round) => round.status === "open") ?? null;
}

function targetsOf(snapshot: VettingSnapshot, round: VettingRoundRecord | null): VettingTarget[] {
  const targets: Array<{ targetType: VettingTargetType; songId: string | null; title: string }> = [
    { targetType: "book", songId: null, title: "Book" },
    ...snapshot.songs.map((song) => ({ targetType: "song" as const, songId: song.id, title: song.title })),
  ];
  return targets.map((target) => {
    const rule = round ? snapshot.rules.find((item) => item.roundId === round.id && sameTarget(item, target)) : undefined;
    const reviews = round ? snapshot.reviews.filter((item) => item.roundId === round.id && sameTarget(item, target)) : [];
    const approval = round ? snapshot.approvals.find((item) => item.roundId === round.id && sameTarget(item, target)) : undefined;
    return {
      ...target,
      count: rule ? reviews.filter((review) => ruleMet(rule, [review])).length : reviews.length,
      met: rule ? ruleMet(rule, reviews) : false,
      ownerApproved: approval?.ownerApproved ?? false,
      pmApproved: approval?.pmApproved ?? false,
    };
  });
}

function present(snapshot: VettingSnapshot, canManage: boolean): VettingStatus {
  const round = openRound(snapshot);
  return {
    workflowPhase: snapshot.project?.workflowPhase ?? "planning",
    catalogStatus: snapshot.project?.catalogStatus ?? "in_development",
    canManage,
    round,
    rules: round ? snapshot.rules.filter((rule) => rule.roundId === round.id) : [],
    reviews: round ? snapshot.reviews.filter((review) => review.roundId === round.id) : [],
    targets: targetsOf(snapshot, round),
    lines: snapshot.lines,
  };
}

function requirePhase(snapshot: VettingSnapshot) {
  if (!snapshot.project) return null;
  if (snapshot.project.workflowPhase !== "demo_vetting") {
    throw new ValidationError("The project is not in Demo vetting");
  }
  return snapshot.project;
}

function targetOf(input: { targetType?: string; songId?: string | null }, songs: Array<{ id: string }>) {
  if (input.targetType === "book") {
    if (input.songId) throw new ValidationError("The book belongs to the project");
    return { targetType: "book" as const, songId: null };
  }
  if (input.targetType === "song" && songs.some((song) => song.id === input.songId)) {
    return { targetType: "song" as const, songId: input.songId ?? null };
  }
  throw new ValidationError("Choose a target");
}

function ruleInput(input: { minReviews?: number; minScore?: number | null; requireComment?: boolean }) {
  if (!Number.isInteger(input.minReviews) || (input.minReviews ?? 0) < 1) {
    throw new ValidationError("Enter a minimum number of reviews");
  }
  if (input.minScore !== null && input.minScore !== undefined && (!Number.isInteger(input.minScore) || input.minScore < 1 || input.minScore > 5)) {
    throw new ValidationError("Enter a score from 1 to 5");
  }
  return {
    minReviews: input.minReviews ?? 1,
    minScore: input.minScore ?? null,
    requireComment: input.requireComment === true,
  };
}

export function createVettingService(
  repository: VettingRepository,
  gate: ScriptGate,
  rolesForUser: (userId: string) => Promise<Array<{ projectId: string; role: LabRole }>>,
  isPlatformMember: (userId: string) => Promise<boolean>,
  snapshot: (actor: Actor, projectId: string) => Promise<{ id: string } | null>,
  nextId: (prefix: string) => string,
): VettingService {
  async function roleNames(actor: Actor, projectId: string) {
    if (!actor.userId) return [];
    return (await rolesForUser(actor.userId)).filter((role) => role.projectId === projectId).map((role) => role.role);
  }

  async function manager(actor: Actor, projectId: string) {
    const open = await gate.open(actor, projectId);
    if (!open) return null;
    const names = await roleNames(actor, projectId);
    if (!names.includes("owner") && !names.includes("project_manager")) {
      throw new TenantScopeError("You cannot change this project");
    }
    return names;
  }

  return {
    async status(actor, projectId) {
      if (!(await gate.open(actor, projectId))) return null;
      const snapshotState = await repository.read(projectId);
      const names = await roleNames(actor, projectId);
      return present(snapshotState, names.includes("owner") || names.includes("project_manager"));
    },
    async publicSummary(slug) {
      const projectId = await repository.findBySlug(slug);
      if (!projectId) return null;
      const snapshotState = await repository.read(projectId);
      const round = openRound(snapshotState);
      if (!snapshotState.project || !round) return null;
      const status = present(snapshotState, false);
      return {
        title: snapshotState.project.title,
        audience: round.audience,
        lines: status.lines,
        targets: status.targets.map(({ targetType, songId, title, count, met }) => ({ targetType, songId, title, count, met })),
      };
    },
    async startRound(actor, projectId, input) {
      if (!(await manager(actor, projectId))) return null;
      const snapshotState = await repository.read(projectId);
      if (!requirePhase(snapshotState)) return null;
      const audience = input.audience === "project" ? "project" : input.audience === "public" || input.audience === undefined ? "public" : null;
      if (!audience) throw new ValidationError("Choose an audience");
      const versionId = input.snapshot === false ? null : (await snapshot(actor, projectId))?.id ?? null;
      if (input.snapshot !== false && !versionId) {
        throw new ValidationError("The snapshot was not saved");
      }
      await repository.openRound(projectId, { versionId, audience });
      return present(await repository.read(projectId), true);
    },
    async setRule(actor, projectId, input) {
      if (!(await manager(actor, projectId))) return null;
      const snapshotState = await repository.read(projectId);
      if (!requirePhase(snapshotState)) return null;
      const round = openRound(snapshotState);
      if (!round) throw new ValidationError("Start a vetting round first");
      const target = targetOf(input, snapshotState.songs);
      const rule = ruleInput(input);
      await repository.saveRule({ id: nextId("rule"), roundId: round.id, ...target, ...rule });
      return present(await repository.read(projectId), true);
    },
    async review(actor, projectId, input) {
      const open = await gate.open(actor, projectId);
      const snapshotState = await repository.read(projectId);
      if (!snapshotState.project) return open ? null : null;
      if (!requirePhase(snapshotState)) return null;
      const round = openRound(snapshotState);
      if (!round) throw new ValidationError("Start a vetting round first");
      if (!actor.userId) throw new TenantScopeError("You cannot review this project");
      const names = await roleNames(actor, projectId);
      if (names.includes("owner")) {
        throw new ValidationError("The owner cannot review this project");
      }
      const target = targetOf(input, snapshotState.songs);
      const rule = snapshotState.rules.find((item) => item.roundId === round.id && sameTarget(item, target));
      if (!rule) throw new ValidationError("Set a review rule first");
      const score = input.score === undefined ? null : input.score;
      if (score !== null && (!Number.isInteger(score) || score < 1 || score > 5)) {
        throw new ValidationError("Enter a score from 1 to 5");
      }
      const body = (input.body ?? "").trim();
      if (round.audience === "public") {
        if (!(await isPlatformMember(actor.userId))) {
          throw new TenantScopeError("You cannot review this project");
        }
      } else if ((rule.minScore !== null || score !== null) && !names.includes("voter")) {
        throw new TenantScopeError("You cannot review this project");
      } else if ((rule.requireComment || body !== "") && !names.includes("commenter")) {
        throw new TenantScopeError("You cannot review this project");
      } else if (!names.includes("voter") && !names.includes("commenter")) {
        throw new TenantScopeError("You cannot review this project");
      }
      await repository.saveReview({
        id: nextId("review"),
        roundId: round.id,
        ...target,
        userId: actor.userId,
        score,
        body,
      });
      const namesAfter = names;
      return present(await repository.read(projectId), namesAfter.includes("owner") || namesAfter.includes("project_manager"));
    },
    async approve(actor, projectId, input) {
      const names = await manager(actor, projectId);
      if (!names) return null;
      const snapshotState = await repository.read(projectId);
      if (!requirePhase(snapshotState)) return null;
      const round = openRound(snapshotState);
      if (!round) throw new ValidationError("Start a vetting round first");
      const target = targetOf(input, snapshotState.songs);
      const rule = snapshotState.rules.find((item) => item.roundId === round.id && sameTarget(item, target));
      const reviews = snapshotState.reviews.filter((item) => item.roundId === round.id && sameTarget(item, target));
      if (!rule || !ruleMet(rule, reviews)) {
        throw new ValidationError("This target has not met its review rule");
      }
      const existing = snapshotState.approvals.find((item) => item.roundId === round.id && sameTarget(item, target));
      const flag = names.includes("owner") ? "owner" : "project_manager";
      await repository.saveApproval({
        id: existing?.id ?? nextId("approval"),
        roundId: round.id,
        ...target,
        ownerApproved: flag === "owner" ? true : (existing?.ownerApproved ?? false),
        pmApproved: flag === "project_manager" ? true : (existing?.pmApproved ?? false),
      });
      return present(await repository.read(projectId), true);
    },
    async enterBetaPrep(actor, projectId) {
      if (!(await manager(actor, projectId))) return null;
      const snapshotState = await repository.read(projectId);
      if (!requirePhase(snapshotState)) return null;
      const round = openRound(snapshotState);
      const targets = targetsOf(snapshotState, round);
      if (!round || targets.some((target) => !target.met || !target.ownerApproved || !target.pmApproved)) {
        throw new ValidationError("Every target still needs approval");
      }
      await repository.enterBetaPrep(projectId);
      return present(await repository.read(projectId), true);
    },
    idForSlug(slug) {
      return repository.findBySlug(slug);
    },
  };
}
