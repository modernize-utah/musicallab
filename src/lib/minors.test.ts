import { assertMayCast, hasGuardian, resolvePolicy, type PersonRelationship } from "@/lib/minors";
import { ValidationError } from "@/server/tenancy/errors";

const policy = { state: "default", guardianRequiredUnder: 18, chatLimited: true };
const today = "2026-12-09";

describe("minor policy", () => {
  it("uses the default row when the company state has no policy", () => {
    const resolved = resolvePolicy("UT", [policy, { state: "CA", guardianRequiredUnder: 17, chatLimited: true }]);
    expect(resolved.state).toBe("default");
  });

  it("refuses a cast without a birth date or a guardian, and allows one after a guardian link", () => {
    expect(() => assertMayCast({ userId: "user_youth", birthDate: null, relationships: [], policy, today })).toThrow(ValidationError);
    expect(() =>
      assertMayCast({ userId: "user_youth", birthDate: "2012-01-01", relationships: [], policy, today }),
    ).toThrow("A guardian is required before this person can join the cast");
    const sibling: PersonRelationship = { kind: "sibling", fromUserId: "user_other", toUserId: "user_youth" };
    expect(hasGuardian("user_youth", [sibling])).toBe(false);
    expect(() => assertMayCast({ userId: "user_youth", birthDate: "2012-01-01", relationships: [sibling], policy, today })).toThrow(
      ValidationError,
    );
    const guardian: PersonRelationship = { kind: "guardian", fromUserId: "user_adult", toUserId: "user_youth" };
    expect(() =>
      assertMayCast({ userId: "user_youth", birthDate: "2012-01-01", relationships: [guardian], policy, today }),
    ).not.toThrow();
  });
});
