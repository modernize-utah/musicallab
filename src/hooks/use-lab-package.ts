"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";

/**
 * The demo package and the beta materials share one shape: a status read plus accept and revoke
 * actions by the owner or the project manager.
 */
export function useLabPackage<T>(options: {
  queryKey: readonly unknown[];
  url: string;
  pick: (body: Record<string, unknown>) => T;
}) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: options.queryKey,
    queryFn: async () => options.pick(await apiFetch<Record<string, unknown>>(options.url)),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: options.queryKey });
  const accept = useMutation({
    mutationFn: () => apiFetch(`${options.url}/accept`, { method: "POST" }),
    onSuccess: async () => {
      await refresh();
      toast.success("Accepted");
    },
  });
  const revoke = useMutation({
    mutationFn: () => apiFetch(`${options.url}/revoke`, { method: "POST" }),
    onSuccess: async () => {
      await refresh();
      toast.success("Acceptance revoked");
    },
  });
  return { query, refresh, accept, revoke };
}
