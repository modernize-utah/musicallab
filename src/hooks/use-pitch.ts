"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { MaterialKind } from "@/lib/pitch-kinds";
import type { RatingSummary } from "@/lib/pitch-rating";
import type { PitchStanding } from "@/lib/pitch-standing";
import { queryKeys } from "@/lib/query-keys";

export type PitchMaterial = {
  id: string;
  kind: MaterialKind;
  title: string;
  body: string;
  url: string;
  pathname: string;
  contentType: string;
  position: number;
};

export type PitchDetail = {
  id: string;
  title: string;
  premise: string;
  outline: string;
  storyline: string;
  slug: string | null;
  status: "draft" | "published";
  publishedAt: string | null;
  updatedAt: string;
  materials: PitchMaterial[];
};

export type PitchPayload = { pitch: PitchDetail; rating?: RatingSummary | null };
export type PitchResult = { pitch: PitchDetail };

export function usePitch(pitchId: string) {
  return useQuery({
    queryKey: queryKeys.pitches.detail(pitchId),
    queryFn: () => apiFetch<PitchPayload>(`/api/bff/pitches/${pitchId}`),
  });
}

export function usePitchStanding(pitchId: string, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.pitches.standing(pitchId),
    enabled,
    queryFn: async () => (await apiFetch<{ standing: PitchStanding }>(`/api/bff/pitches/${pitchId}/eligibility`)).standing,
  });
}

/**
 * Stores a pitch returned by a mutation. A rating only applies to a published pitch, so it is
 * dropped when the pitch goes back to draft.
 */
export function useStorePitch(pitchId: string) {
  const client = useQueryClient();
  return (pitch: PitchDetail, options: { refetchStanding?: boolean } = {}) => {
    client.setQueryData<PitchPayload>(queryKeys.pitches.detail(pitchId), (previous) => ({
      pitch,
      rating: pitch.status === "published" ? previous?.rating ?? null : null,
    }));
    if (options.refetchStanding) {
      void client.invalidateQueries({ queryKey: queryKeys.pitches.detail(pitchId) });
      void client.invalidateQueries({ queryKey: queryKeys.pitches.standing(pitchId) });
    }
  };
}
