"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

export type ProductionScript = {
  title: string;
  characters: Array<{ sourceId: string; name: string }>;
  acts: Array<{ title: string; scenes: Array<{ id: string; title: string; lines: Array<{ rendered: string }> }> }>;
  songs?: Array<{ id: string; title: string }>;
};

export type CastBoardData = {
  canManage: boolean;
  characters: Array<{ id: string; name: string }>;
  casts: Array<{ id: string; name: string; placements: Array<{ userId: string; characterName: string; understudy: boolean }> }>;
};

export function useProductionScript(licenseId: string) {
  return useQuery({
    queryKey: queryKeys.productions.script(licenseId),
    queryFn: async () => (await apiFetch<{ script: ProductionScript }>(`/api/bff/productions/${licenseId}/script`)).script,
  });
}

export function useCastBoard(licenseId: string) {
  return useQuery({
    queryKey: queryKeys.productions.casts(licenseId),
    queryFn: () => apiFetch<CastBoardData>(`/api/bff/productions/${licenseId}/casts`),
  });
}
