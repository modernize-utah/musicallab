import { parseBirthDate } from "@/lib/age";
import { ValidationError } from "@/server/tenancy/errors";

export type MinorPolicy = {
  state: string;
  guardianRequiredUnder: number;
  chatLimited: boolean;
};

export type PersonRelationship = {
  kind: "parent" | "guardian" | "sibling";
  fromUserId: string;
  toUserId: string;
};

export function ageOn(birthDate: string, today: string) {
  const [year, month, day] = parseBirthDate(birthDate).split("-").map(Number) as [number, number, number];
  const [todayYear, todayMonth, todayDay] = parseBirthDate(today).split("-").map(Number) as [number, number, number];
  let age = todayYear - year;
  if (todayMonth < month || (todayMonth === month && todayDay < day)) age -= 1;
  return age;
}

export function resolvePolicy(state: string | null, policies: MinorPolicy[]): MinorPolicy {
  const named = state ? policies.find((policy) => policy.state === state) : undefined;
  return (
    named ??
    policies.find((policy) => policy.state === "default") ?? {
      state: "default",
      guardianRequiredUnder: 18,
      chatLimited: true,
    }
  );
}

export function hasGuardian(userId: string, relationships: PersonRelationship[]) {
  return relationships.some(
    (link) => (link.kind === "parent" || link.kind === "guardian") && link.toUserId === userId,
  );
}

export function assertMayCast(input: {
  userId: string;
  birthDate: string | null;
  relationships: PersonRelationship[];
  policy: MinorPolicy;
  today: string;
}) {
  if (!input.birthDate) throw new ValidationError("A birth date is required before this person can join the cast");
  if (ageOn(input.birthDate, input.today) < input.policy.guardianRequiredUnder && !hasGuardian(input.userId, input.relationships)) {
    throw new ValidationError("A guardian is required before this person can join the cast");
  }
}

export function assertMayMessage(input: {
  userId: string;
  birthDate: string | null;
  relationships: PersonRelationship[];
  policy: MinorPolicy;
  today: string;
}) {
  if (!input.birthDate || (ageOn(input.birthDate, input.today) < input.policy.guardianRequiredUnder && !hasGuardian(input.userId, input.relationships))) {
    throw new ValidationError("A guardian is required before this person can be messaged");
  }
}

export function assertAdultGuardian(birthDate: string | null, policy: MinorPolicy, today: string) {
  if (!birthDate || ageOn(birthDate, today) < policy.guardianRequiredUnder) {
    throw new ValidationError("A parent or guardian must have a birth date showing they are old enough");
  }
}
