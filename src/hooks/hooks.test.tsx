/**
 * @jest-environment jsdom
 */
import { waitFor } from "@testing-library/react";
import { useLabProject } from "@/hooks/use-lab-project";
import { usePaymentStatus, usePaymentsConfig } from "@/hooks/use-payments";
import { queryKeys } from "@/lib/query-keys";
import { mockFetch, renderHookWithQuery } from "@/test/render";

describe("domain hooks", () => {
  it("usePaymentsConfig is undefined while loading, then a boolean", async () => {
    mockFetch({ "/api/bff/payments/config": { body: { configured: true } } });

    const { result } = renderHookWithQuery(() => usePaymentsConfig());

    expect(result.current).toBeUndefined();
    await waitFor(() => expect(result.current).toBe(true));
  });

  it("useLabProject unwraps the project and caches it under the shared key", async () => {
    const project = { id: "project_1", title: "Spring show" };
    mockFetch({ "/api/bff/lab-projects/project_1": { body: { project } } });

    const { result, client } = renderHookWithQuery(() => useLabProject("project_1"));

    await waitFor(() => expect(result.current.data).toEqual(project));
    expect(client.getQueryData(queryKeys.labProjects.detail("project_1"))).toEqual(project);
  });

  it("useLabProject reports the server's error instead of retrying", async () => {
    mockFetch({ "/api/bff/lab-projects/missing": { status: 404, body: { error: "Project was not found" } } });

    const { result } = renderHookWithQuery(() => useLabProject("missing"));

    await waitFor(() => expect(result.current.error).toEqual(new Error("Project was not found")));
  });

  it("usePaymentStatus waits for an id, then unwraps the payment", async () => {
    const payment = { status: "paid", amountCents: 1500, reference: "Z-1" };
    const fetch = mockFetch({ "/api/bff/payments/status?purpose=ticket_order&localId=order_1": { body: { payment } } });

    const idle = renderHookWithQuery(() => usePaymentStatus("ticket_order", ""));
    expect(idle.result.current.fetchStatus).toBe("idle");
    expect(fetch).not.toHaveBeenCalled();

    const { result } = renderHookWithQuery(() => usePaymentStatus("ticket_order", "order_1"));
    await waitFor(() => expect(result.current.data).toEqual(payment));
  });
});
