export type RoleRecord = {
  userId: string;
  role: string;
  organizationId: string | null;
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
