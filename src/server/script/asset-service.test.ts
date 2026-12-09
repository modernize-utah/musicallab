import type { Actor } from "@/server/auth/actor";
import type { LabRole } from "@/lib/lab-project";
import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { labAssetPath } from "@/server/files/lab-asset-path";
import { createScriptGate } from "@/server/script/access";
import { createAssetService, type AssetRepository, type LabAsset } from "@/server/script/asset-service";
import { TenantScopeError, ValidationError } from "@/server/tenancy/errors";

const owner: Actor = { method: "session", userId: "user_owner", tenantId: PLATFORM_TENANT_ID, email: "owner@example.com" };
const outsider: Actor = { method: "session", userId: "user_out", tenantId: PLATFORM_TENANT_ID, email: "out@example.com" };
const producer: Actor = { method: "api-key", userId: null, tenantId: "tenant_school", email: null };

function service() {
  const assets: LabAsset[] = [];
  const removed: string[] = [];
  const repository: AssetRepository = {
    async list(projectId) {
      return assets.filter((asset) => asset.projectId === projectId);
    },
    async find(id) {
      return assets.find((asset) => asset.id === id) ?? null;
    },
    async create(asset) {
      assets.push(asset);
    },
    async update(asset) {
      const index = assets.findIndex((row) => row.id === asset.id);
      if (index >= 0) assets[index] = asset;
    },
    async remove(id) {
      const index = assets.findIndex((asset) => asset.id === id);
      if (index >= 0) assets.splice(index, 1);
    },
    async pathnameCited(pathname) {
      return pathname.endsWith("/asset_kept");
    },
  };
  const roles = new Map<string, Array<{ projectId: string; role: LabRole }>>([["user_owner", [{ projectId: "proj_a", role: "owner" }]]]);
  const gate = createScriptGate(
    {
      async project(id) {
        return id === "proj_a" ? { id } : null;
      },
      async rolesForUser(userId) {
        return roles.get(userId) ?? [];
      },
    },
    async () => {
      throw new TenantScopeError("staff required");
    },
  );
  return {
    assets: createAssetService(repository, gate, async (userId) => roles.get(userId) ?? [], async (pathname) => {
      removed.push(pathname);
    }),
    rows: assets,
    removed,
  };
}

describe("project assets", () => {
  it("rejects ai authorship and a pathname outside the project", async () => {
    const { assets, rows } = service();
    const pathname = labAssetPath("proj_a", "asset_logo");
    await expect(
      assets.createAsset(owner, "proj_a", { label: "main logo", tags: ["branding"], pathname, contentType: "image/png", size: 12, authorship: "ai_demo" }),
    ).rejects.toThrow(/human/);
    await expect(
      assets.createAsset(owner, "proj_a", {
        label: "main logo",
        pathname: labAssetPath("proj_b", "asset_logo"),
        authorship: "human",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(rows).toEqual([]);
  });

  it("updates the label without changing the pathname and hides the file from someone with no role", async () => {
    const { assets, rows, removed } = service();
    const pathname = labAssetPath("proj_a", "asset_logo");
    const created = await assets.createAsset(owner, "proj_a", { label: "main logo", tags: ["branding"], pathname, size: 4, authorship: "human" });
    const updated = await assets.updateAsset(owner, "proj_a", created!.id, { label: "Poster logo", tags: ["branding", "print"] });
    expect(updated?.pathname).toBe(pathname);
    expect(updated?.authorship).toBe("human");
    expect(await assets.readAsset(outsider, "proj_a", created!.id)).toBeNull();
    expect(await assets.listAssets(producer, "proj_a")).toBeNull();
    await assets.deleteAsset(owner, "proj_a", created!.id);
    expect(removed).toEqual([pathname]);
    expect(rows).toEqual([]);
  });

  it("leaves the blob in place when a snapshot still cites that pathname", async () => {
    const { assets, rows, removed } = service();
    const pathname = labAssetPath("proj_a", "asset_kept");
    const created = await assets.createAsset(owner, "proj_a", { label: "main logo", pathname, size: 4, authorship: "human" });
    await assets.deleteAsset(owner, "proj_a", created!.id);
    expect(removed).toEqual([]);
    expect(rows).toEqual([]);
  });
});
