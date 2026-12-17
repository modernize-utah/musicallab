import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { ValidationError } from "@/server/tenancy/errors";

type ProjectFolder = "assets" | "demo" | "beta";

function projectPrefix(folder: ProjectFolder, projectId: string) {
  return `tenants/${PLATFORM_TENANT_ID}/lab-projects/${projectId}/${folder}/`;
}

function assertProjectPath(folder: ProjectFolder, projectId: string, pathname: string) {
  const prefix = projectPrefix(folder, projectId);
  const id = pathname.slice(prefix.length);
  if (!pathname.startsWith(prefix) || pathname.includes("..") || id.includes("/") || !/^asset_[A-Za-z0-9_-]+$/.test(id)) {
    throw new ValidationError("That file is outside this project");
  }
  return id;
}

export const labAssetPrefix = (projectId: string) => projectPrefix("assets", projectId);
export const labAssetPath = (projectId: string, assetId: string) => `${labAssetPrefix(projectId)}${assetId}`;
export const assertLabAssetPath = (projectId: string, pathname: string) => assertProjectPath("assets", projectId, pathname);

export const demoAssetPrefix = (projectId: string) => projectPrefix("demo", projectId);
export const demoAssetPath = (projectId: string, assetId: string) => `${demoAssetPrefix(projectId)}${assetId}`;
export const assertDemoAssetPath = (projectId: string, pathname: string) => assertProjectPath("demo", projectId, pathname);

export const betaAssetPrefix = (projectId: string) => projectPrefix("beta", projectId);
export const betaAssetPath = (projectId: string, assetId: string) => `${betaAssetPrefix(projectId)}${assetId}`;
export const assertBetaAssetPath = (projectId: string, pathname: string) => assertProjectPath("beta", projectId, pathname);
