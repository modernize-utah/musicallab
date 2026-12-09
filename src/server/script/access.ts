import type { Actor } from "@/server/auth/actor";
import type { LabRole } from "@/lib/lab-project";
import type { PlatformService } from "@/server/platform/platform-service";
import { TenantScopeError } from "@/server/tenancy/errors";

export type ScriptAccess = "write" | "read";

const WRITERS = new Set<LabRole>(["owner", "project_manager", "collaborator"]);

export function canWriteScript(roles: LabRole[], staff: boolean) {
  return staff || roles.some((role) => WRITERS.has(role));
}

export function canReadScript(roles: LabRole[], staff: boolean) {
  return staff || roles.length > 0;
}

export function createScriptGate(
  repository: {
    project(id: string): Promise<{ id: string } | null>;
    rolesForUser(userId: string): Promise<Array<{ projectId: string; role: LabRole }>>;
  },
  requireStaff: PlatformService["requireStaff"],
) {
  return {
    async open(actor: Actor, projectId: string): Promise<ScriptAccess | null> {
      const project = await repository.project(projectId);
      if (!project) {
        return null;
      }
      let staff = false;
      try {
        await requireStaff(actor);
        staff = true;
      } catch (error) {
        if (!(error instanceof TenantScopeError)) {
          throw error;
        }
      }
      if (staff) {
        return "write";
      }
      if (!actor.userId) {
        return null;
      }
      const roles = (await repository.rolesForUser(actor.userId))
        .filter((role) => role.projectId === projectId)
        .map((role) => role.role);
      if (!canReadScript(roles, false)) {
        return null;
      }
      return canWriteScript(roles, false) ? "write" : "read";
    },
  };
}

export type ScriptGate = ReturnType<typeof createScriptGate>;
