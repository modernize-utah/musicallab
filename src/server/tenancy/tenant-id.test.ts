import { tenantSlugFromHost } from "@/server/tenancy/tenant-id";
import { TenantScopeError } from "@/server/tenancy/errors";
import { assertTenantId } from "@/server/tenancy/tenant-id";

describe("tenant ids", () => {
  it("rejects empty and short ids", () => {
    expect(() => assertTenantId("")).toThrow(TenantScopeError);
    expect(() => assertTenantId("short")).toThrow(TenantScopeError);
    expect(() => assertTenantId("tenant acme")).toThrow(TenantScopeError);
  });

  it("accepts a stable tenant id", () => {
    expect(() => assertTenantId("tenant_acme")).not.toThrow();
  });
});

describe("tenant hostnames", () => {
  it("reads a single subdomain label", () => {
    expect(tenantSlugFromHost("acme.example.com", "example.com")).toBe("acme");
    expect(tenantSlugFromHost("acme.example.com:3000", "example.com")).toBe("acme");
  });

  it("ignores the apex, localhost, and nested hosts", () => {
    expect(tenantSlugFromHost("example.com", "example.com")).toBeNull();
    expect(tenantSlugFromHost("localhost:3000", "localhost")).toBeNull();
    expect(tenantSlugFromHost("a.b.example.com", "example.com")).toBeNull();
  });
});
