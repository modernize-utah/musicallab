import { actorFromSession } from "@/server/auth/session-actor";

describe("session actors", () => {
  it("requires a signed-in user and a selected community for tenant routes", () => {
    expect(actorFromSession({ userId: null, email: null, activeTenantId: null }, { requireTenant: false })).toMatchObject({
      status: 401,
    });
    expect(
      actorFromSession({ userId: "user_1234", email: "a@example.com", activeTenantId: null }, { requireTenant: true }),
    ).toMatchObject({ status: 409 });
  });

  it("allows a signed-in user with no community on user routes", () => {
    expect(
      actorFromSession({ userId: "user_1234", email: "a@example.com", activeTenantId: null }, { requireTenant: false }),
    ).toEqual({
      ok: true,
      actor: { tenantId: null, userId: "user_1234", email: "a@example.com", method: "session" },
    });
  });

  it("returns the active community for tenant routes", () => {
    expect(
      actorFromSession(
        { userId: "user_1234", email: "a@example.com", activeTenantId: "tenant_acme" },
        { requireTenant: true },
      ),
    ).toEqual({
      ok: true,
      actor: { tenantId: "tenant_acme", userId: "user_1234", email: "a@example.com", method: "session" },
    });
  });
});
