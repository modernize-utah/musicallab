import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { ValidationError } from "@/server/tenancy/errors";

export function betaAssetPrefix(projectId: string) {
  return `tenants/${PLATFORM_TENANT_ID}/lab-projects/${projectId}/beta/`;
}

export function betaAssetPath(projectId: string, assetId: string) {
  return `${betaAssetPrefix(projectId)}${assetId}`;
}

export function assertBetaAssetPath(projectId: string, pathname: string) {
  const prefix = betaAssetPrefix(projectId);
  const id = pathname.slice(prefix.length);
  if (!pathname.startsWith(prefix) || pathname.includes("..") || id.includes("/") || !/^asset_[A-Za-z0-9_-]+$/.test(id)) {
    throw new ValidationError("That file is outside this project");
  }
  return id;
}
