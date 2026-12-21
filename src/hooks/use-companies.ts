"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

export type Company = { id: string; name: string; roles: string[]; slug?: string; description?: string };

type CompaniesResponse = {
  communities: Company[];
  activeTenantId: string | null;
};

/** Memberships plus the active company id from the session. */
export function useCompanies() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const query = useQuery({
    queryKey: queryKeys.communities,
    queryFn: () => apiFetch<CompaniesResponse>("/api/bff/communities"),
  });
  const activate = useMutation({
    mutationFn: async (tenantId: string) => apiFetch("/api/bff/tenants/active", { method: "POST", body: { tenantId } }),
    onSuccess: async (_data, tenantId) => {
      await queryClient.cancelQueries();
      queryClient.removeQueries({
        predicate: (cached) =>
          cached.queryKey[0] !== queryKeys.communities[0] && cached.queryKey[0] !== queryKeys.platformMe[0],
      });
      queryClient.setQueryData<CompaniesResponse>(queryKeys.communities, (current) =>
        current ? { ...current, activeTenantId: tenantId } : current,
      );
      await queryClient.invalidateQueries({ queryKey: queryKeys.communities });
      router.push("/app");
    },
  });

  return {
    ...query,
    companies: query.data?.communities ?? [],
    activeTenantId: query.data?.activeTenantId ?? null,
    activate,
  };
}
