import { randomBytes } from "node:crypto";
import type { PitchStanding, StaffDecisionName } from "@/lib/pitch-standing";
import { averageDisplay } from "@/server/pitches/rating-service";
import type { Actor } from "@/server/auth/actor";
import { sponsorshipGates } from "@/server/pitches/eligibility";
import type { PlatformService } from "@/server/platform/platform-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

export type DecisionInput = {
  score: number;
  decision: StaffDecisionName;
  tosCompliant: boolean;
  comment?: string;
};

export type StoredDecision = {
  id: string;
  pitchId: string;
  staffUserId: string;
  score: number;
  decision: StaffDecisionName;
  tosCompliant: boolean;
  comment: string;
  updatedAt: string;
};

export type StoredDecisionEvent = {
  id: string;
  pitchId: string;
  staffUserId: string;
  score: number;
  decision: StaffDecisionName;
  tosCompliant: boolean;
  comment: string;
  createdAt: string;
};

export type QueuePitch = {
  id: string;
  title: string;
  ownerUserId: string;
  status: "draft" | "published";
};

export type StaffDecisionRepository = {
  pitch(id: string): Promise<QueuePitch | null>;
  publishedPitches(): Promise<QueuePitch[]>;
  decision(pitchId: string): Promise<StoredDecision | null>;
  decisions(): Promise<StoredDecision[]>;
  save(decision: StoredDecision, event: StoredDecisionEvent): Promise<void>;
  ratingScores(): Promise<Array<{ pitchId: string; score: number }>>;
  thresholds(): Promise<{ minRatings: number; minAverage: number }>;
};

export type QueueRow = {
  id: string;
  title: string;
  count: number;
  averageDisplay: string;
  decision: StaffDecisionName | "waiting";
  tosCompliant: boolean;
  eligible: boolean;
};

export type StaffPitch = {
  id: string;
  title: string;
  summary: PitchStanding;
  decision: StoredDecision | null;
  eligible: boolean;
};

export type OwnerDecision = {
  pitchId: string;
  decision: StaffDecisionName;
  tosCompliant: boolean;
  comment: string;
  updatedAt: string;
};

export type StaffDecisionService = {
  save(actor: Actor, pitchId: string, input: DecisionInput): Promise<StaffPitch>;
  getForStaff(actor: Actor, pitchId: string): Promise<StaffPitch | null>;
  listQueue(actor: Actor): Promise<QueueRow[]>;
  getForOwner(actor: Actor, pitchId: string): Promise<OwnerDecision | null>;
  eligibility(actor: Actor, pitchId: string): Promise<PitchStanding | null>;
  isSponsorshipEligible(pitchId: string): Promise<boolean>;
};

function createId(prefix: string) {
  return `${prefix}_${randomBytes(12).toString("base64url")}`;
}

function assertInput(input: DecisionInput) {
  if (!Number.isInteger(input.score) || input.score < 1 || input.score > 5) {
    throw new ValidationError("A staff score is a whole number from 1 to 5");
  }
  if (input.decision !== "greenlit" && input.decision !== "rejected") {
    throw new ValidationError("The decision is greenlit or rejected");
  }
  if (typeof input.tosCompliant !== "boolean") {
    throw new ValidationError("Terms compliance is yes or no");
  }
}

async function isStaff(actor: Actor, platform: Pick<PlatformService, "requireStaff">) {
  try {
    await platform.requireStaff(actor);
    return true;
  } catch (error) {
    if (error instanceof TenantScopeError) {
      return false;
    }
    throw error;
  }
}

function totals(scores: Array<{ pitchId: string; score: number }>, pitchId: string) {
  const mine = scores.filter((row) => row.pitchId === pitchId);
  return {
    count: mine.length,
    scoreSum: mine.reduce((total, row) => total + row.score, 0),
  };
}

function standingFor(
  pitchId: string,
  scores: Array<{ pitchId: string; score: number }>,
  thresholds: { minRatings: number; minAverage: number },
  decision: StoredDecision | null,
): PitchStanding {
  const { count, scoreSum } = totals(scores, pitchId);
  const gates = sponsorshipGates({
    count,
    scoreSum,
    minRatings: thresholds.minRatings,
    minAverage: thresholds.minAverage,
    decision: decision?.decision ?? null,
    tosCompliant: decision?.tosCompliant ?? false,
  });
  return {
    count,
    scoreSum,
    averageDisplay: averageDisplay(scoreSum, count),
    minRatings: thresholds.minRatings,
    minAverage: thresholds.minAverage,
    ...gates,
    decision: decision?.decision ?? null,
    comment: decision?.comment ?? "",
  };
}

export function createStaffDecisionService(
  repository: StaffDecisionRepository,
  platform: Pick<PlatformService, "requireStaff">,
): StaffDecisionService {
  async function pitchOrNull(pitchId: string) {
    const pitch = await repository.pitch(pitchId);
    if (!pitch || pitch.status !== "published") {
      return null;
    }
    return pitch;
  }

  async function staffPitch(pitchId: string): Promise<StaffPitch | null> {
    const pitch = await pitchOrNull(pitchId);
    if (!pitch) {
      return null;
    }
    const [decision, scores, thresholds] = await Promise.all([
      repository.decision(pitchId),
      repository.ratingScores(),
      repository.thresholds(),
    ]);
    const summary = standingFor(pitchId, scores, thresholds, decision);
    return {
      id: pitch.id,
      title: pitch.title,
      summary,
      decision,
      eligible: summary.eligible,
    };
  }

  return {
    async save(actor, pitchId, input) {
      assertInput(input);
      await platform.requireStaff(actor);
      if (!actor.userId) {
        throw new ValidationError("A platform staff member is required");
      }
      const pitch = await repository.pitch(pitchId);
      if (!pitch || pitch.status !== "published") {
        throw new ValidationError("Only a published pitch can be decided");
      }
      const existing = await repository.decision(pitchId);
      const now = new Date().toISOString();
      const comment = input.comment ?? "";
      await repository.save(
        {
          id: existing?.id ?? createId("decision"),
          pitchId,
          staffUserId: actor.userId,
          score: input.score,
          decision: input.decision,
          tosCompliant: input.tosCompliant,
          comment,
          updatedAt: now,
        },
        {
          id: createId("decision_event"),
          pitchId,
          staffUserId: actor.userId,
          score: input.score,
          decision: input.decision,
          tosCompliant: input.tosCompliant,
          comment,
          createdAt: now,
        },
      );
      const result = await staffPitch(pitchId);
      if (!result) {
        throw new ValidationError("Only a published pitch can be decided");
      }
      return result;
    },
    async getForStaff(actor, pitchId) {
      await platform.requireStaff(actor);
      return staffPitch(pitchId);
    },
    async listQueue(actor) {
      await platform.requireStaff(actor);
      const [pitches, decisions, scores, thresholds] = await Promise.all([
        repository.publishedPitches(),
        repository.decisions(),
        repository.ratingScores(),
        repository.thresholds(),
      ]);
      return pitches
        .filter((pitch) => pitch.status === "published")
        .map((pitch) => {
          const current = decisions.find((row) => row.pitchId === pitch.id) ?? null;
          const summary = standingFor(pitch.id, scores, thresholds, current);
          const name: QueueRow["decision"] = current?.decision ?? "waiting";
          return {
            id: pitch.id,
            title: pitch.title,
            count: summary.count,
            averageDisplay: summary.averageDisplay,
            decision: name,
            tosCompliant: current?.tosCompliant ?? false,
            eligible: summary.eligible,
          };
        })
        .sort((left, right) => left.title.localeCompare(right.title));
    },
    async getForOwner(actor, pitchId) {
      const pitch = await pitchOrNull(pitchId);
      if (!pitch) {
        return null;
      }
      const staff = await isStaff(actor, platform);
      if (!staff && actor.userId !== pitch.ownerUserId) {
        return null;
      }
      const decision = await repository.decision(pitchId);
      if (!decision) {
        return null;
      }
      return {
        pitchId: decision.pitchId,
        decision: decision.decision,
        tosCompliant: decision.tosCompliant,
        comment: decision.comment,
        updatedAt: decision.updatedAt,
      };
    },
    async eligibility(actor, pitchId) {
      const pitch = await pitchOrNull(pitchId);
      if (!pitch) {
        return null;
      }
      const staff = await isStaff(actor, platform);
      if (!staff && actor.userId !== pitch.ownerUserId) {
        throw new TenantScopeError("staff required");
      }
      const [decision, scores, thresholds] = await Promise.all([
        repository.decision(pitchId),
        repository.ratingScores(),
        repository.thresholds(),
      ]);
      return standingFor(pitchId, scores, thresholds, decision);
    },
    async isSponsorshipEligible(pitchId) {
      const pitch = await repository.pitch(pitchId);
      if (!pitch || pitch.status !== "published") {
        return false;
      }
      const [decision, scores, thresholds] = await Promise.all([
        repository.decision(pitchId),
        repository.ratingScores(),
        repository.thresholds(),
      ]);
      return standingFor(pitchId, scores, thresholds, decision).eligible;
    },
  };
}
