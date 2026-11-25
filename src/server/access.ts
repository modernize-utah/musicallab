export type RoleRecord = {
  userId: string;
  role: string;
  organizationId: string | null;
};

export type ProjectRoleRecord = {
  userId: string;
  role: string;
};

export function communityRoles(roles: RoleRecord[], userId: string) {
  return roles.filter((role) => role.userId === userId && !role.organizationId);
}

export function canManageCommunity(roles: RoleRecord[], userId: string | null, machine = false) {
  if (machine) {
    return true;
  }
  if (!userId) {
    return false;
  }
  return communityRoles(roles, userId).some((role) => role.role === "owner" || role.role === "admin");
}

export function canCreateProject(
  roles: RoleRecord[],
  userId: string | null,
  organizationId: string | null,
  machine = false,
) {
  if (canManageCommunity(roles, userId, machine)) {
    return true;
  }
  if (!userId || !organizationId) {
    return false;
  }
  return roles.some(
    (role) => role.userId === userId && role.organizationId === organizationId && role.role === "admin",
  );
}

export function canManageProject(input: {
  roles: RoleRecord[];
  memberships: ProjectRoleRecord[];
  userId: string | null;
  machine?: boolean;
}) {
  if (input.machine) {
    return true;
  }
  if (!input.userId) {
    return false;
  }
  if (canManageCommunity(input.roles, input.userId)) {
    return true;
  }
  return input.memberships.some(
    (membership) =>
      membership.userId === input.userId && (membership.role === "manager" || membership.role === "staff"),
  );
}
