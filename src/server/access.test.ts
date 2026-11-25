import { canCreateProject, canManageProject } from "@/server/access";

const roles = [
  { userId: "user_owner", role: "owner", organizationId: null },
  { userId: "user_org", role: "admin", organizationId: "org_school" },
  { userId: "user_member", role: "member", organizationId: null },
];

describe("project access", () => {
  it("lets community managers and organization admins create projects", () => {
    expect(canCreateProject(roles, "user_owner", null)).toBe(true);
    expect(canCreateProject(roles, "user_org", "org_school")).toBe(true);
    expect(canCreateProject(roles, "user_org", null)).toBe(false);
    expect(canCreateProject(roles, "user_member", null)).toBe(false);
  });

  it("lets project staff manage a project", () => {
    expect(
      canManageProject({
        roles,
        memberships: [{ userId: "user_member", role: "staff" }],
        userId: "user_member",
      }),
    ).toBe(true);
    expect(
      canManageProject({
        roles,
        memberships: [],
        userId: "user_member",
      }),
    ).toBe(false);
  });
});
