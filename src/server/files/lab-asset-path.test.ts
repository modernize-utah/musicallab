import { PLATFORM_TENANT_ID } from "@/server/platform/platform-tenant";
import { assertLabAssetPath, labAssetPath } from "@/server/files/lab-asset-path";
import { ValidationError } from "@/server/tenancy/errors";

describe("lab asset paths", () => {
  it("accepts a file stored under the project prefix", () => {
    const pathname = labAssetPath("proj_a", "asset_logo");
    expect(pathname).toBe(`tenants/${PLATFORM_TENANT_ID}/lab-projects/proj_a/assets/asset_logo`);
    expect(assertLabAssetPath("proj_a", pathname)).toBe("asset_logo");
  });

  it("rejects a pathname outside the project prefix", () => {
    expect(() => assertLabAssetPath("proj_a", `tenants/${PLATFORM_TENANT_ID}/lab-projects/proj_b/assets/asset_logo`)).toThrow(ValidationError);
    expect(() => assertLabAssetPath("proj_a", `tenants/${PLATFORM_TENANT_ID}/secret.txt`)).toThrow(/outside this project/);
  });
});
