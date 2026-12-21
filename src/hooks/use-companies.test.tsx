/**
 * @jest-environment jsdom
 */
import { act, waitFor } from "@testing-library/react";
import { useCompanies } from "@/hooks/use-companies";
import { queryKeys } from "@/lib/query-keys";
import { mockFetch, renderHookWithQuery } from "@/test/render";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }),
}));

const companyA = {
  communities: [
    { id: "tenant_a", name: "Harbor High", roles: ["admin"] },
    { id: "tenant_b", name: "North High", roles: ["admin"] },
  ],
  activeTenantId: "tenant_a",
};

const companyB = { ...companyA, activeTenantId: "tenant_b" };

describe("useCompanies", () => {
  it("drops cached brand, productions, and notices after a successful company switch", async () => {
    let active = companyA;
    mockFetch({
      "/api/bff/communities": () => ({ body: active }),
      "/api/bff/tenants/active": () => {
        active = companyB;
        return { body: { ok: true } };
      },
    });

    const { result, client } = renderHookWithQuery(() => useCompanies());
    await waitFor(() => expect(result.current.activeTenantId).toBe("tenant_a"));

    client.setQueryData(queryKeys.brand, { brand: { name: "Harbor High" } });
    client.setQueryData(queryKeys.productions.list, { productions: [{ id: "lic_a", title: "Harbor show" }] });
    client.setQueryData(queryKeys.notices, { notices: [{ id: "notice_a", title: "Harbor notice" }] });
    client.setQueryData(queryKeys.profile, { displayName: "Ada" });

    await act(async () => {
      await result.current.activate.mutateAsync("tenant_b");
    });

    await waitFor(() => expect(result.current.activeTenantId).toBe("tenant_b"));
    expect(client.getQueryData(queryKeys.brand)).toBeUndefined();
    expect(client.getQueryData(queryKeys.productions.list)).toBeUndefined();
    expect(client.getQueryData(queryKeys.notices)).toBeUndefined();
    expect(client.getQueryData(queryKeys.profile)).toBeUndefined();
  });

  it("keeps the previous company cache when the switch fails", async () => {
    mockFetch({
      "/api/bff/communities": { body: companyA },
      "/api/bff/tenants/active": { status: 500, body: { error: "Could not switch company" } },
    });

    const { result, client } = renderHookWithQuery(() => useCompanies());
    await waitFor(() => expect(result.current.activeTenantId).toBe("tenant_a"));
    client.setQueryData(queryKeys.brand, { brand: { name: "Harbor High" } });
    client.setQueryData(queryKeys.productions.list, { productions: [{ id: "lic_a", title: "Harbor show" }] });

    await act(async () => {
      await expect(result.current.activate.mutateAsync("tenant_b")).rejects.toThrow("Could not switch company");
    });

    expect(result.current.activeTenantId).toBe("tenant_a");
    expect(client.getQueryData(queryKeys.brand)).toEqual({ brand: { name: "Harbor High" } });
    expect(client.getQueryData(queryKeys.productions.list)).toEqual({
      productions: [{ id: "lic_a", title: "Harbor show" }],
    });
  });
});
