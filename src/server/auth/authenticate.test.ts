import { authenticateRequest } from "@/server/auth/authenticate";
import { hashApiKey } from "@/server/auth/credentials";

const tenantA = "tenant_acme";

function deps(overrides: Partial<Parameters<typeof authenticateRequest>[1]> = {}) {
  return {
    findApiKey: async (hash: string) => (hash === hashApiKey("wak_acme") ? { tenantId: tenantA } : null),
    ...overrides,
  };
}

describe("authenticateRequest", () => {
  it("maps an API key to its tenant and never to a caller-supplied tenant", async () => {
    const actor = await authenticateRequest(
      new Request("https://app.test/api/v1/notes", { headers: { "x-api-key": "wak_acme" } }),
      deps(),
    );
    expect(actor).toEqual({ tenantId: tenantA, userId: null, email: null, method: "api-key" });
  });

  it("rejects an unknown API key", async () => {
    const actor = await authenticateRequest(
      new Request("https://app.test/api/v1/notes", { headers: { "x-api-key": "wak_missing" } }),
      deps(),
    );
    expect(actor).toBeNull();
  });

  it("rejects a bearer token that is not an API key", async () => {
    const actor = await authenticateRequest(
      new Request("https://app.test/api/v1/notes", {
        headers: { authorization: "Bearer aaa.bbb.ccc" },
      }),
      deps(),
    );
    expect(actor).toBeNull();
  });
});
