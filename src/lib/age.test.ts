import { isUnder18, parseBirthDate } from "@/lib/age";
import { ValidationError } from "@/server/tenancy/errors";

describe("age", () => {
  it("treats someone as under 18 until their birthday", () => {
    expect(isUnder18("2010-06-01", new Date("2028-05-31T12:00:00Z"))).toBe(true);
    expect(isUnder18("2010-06-01", new Date("2028-06-01T12:00:00Z"))).toBe(false);
  });

  it("rejects a birth date that is not a real calendar day", () => {
    expect(() => parseBirthDate("2010-02-31")).toThrow(ValidationError);
  });
});
