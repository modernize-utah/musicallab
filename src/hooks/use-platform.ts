"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

/** The signed-in user's platform role, such as "staff" or "member". */
export function usePlatformMe() {
  return useQuery({
    queryKey: queryKeys.platformMe,
    queryFn: () => apiFetch<{ role: string | null }>("/api/bff/platform/me"),
  });
}
