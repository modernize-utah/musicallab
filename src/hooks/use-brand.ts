"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { TenantBrand } from "@/lib/brand";
import { queryKeys } from "@/lib/query-keys";

export function useBrand() {
  return useQuery({
    queryKey: queryKeys.brand,
    queryFn: () => apiFetch<{ brand: TenantBrand | null }>("/api/bff/brand"),
  });
}

export function useSaveBrand() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (brand: TenantBrand) =>
      apiFetch<{ brand: TenantBrand }>("/api/bff/brand", { method: "PUT", body: brand }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.brand }),
  });
}
