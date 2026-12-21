"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

export type TicketOffer = {
  id: string;
  name: string;
  priceCents: number;
  quantity: number;
  chartId?: string | null;
  limit?: number;
  remaining?: number;
  held?: number;
  sold?: number;
};
export type TicketDeskOffers = { offers: TicketOffer[]; canManage: boolean };
export type Seat = { id: string; section: string; row: string; label: string; free: boolean };
export type ChartSummary = { id: string; name: string };
export type SeatingChart = ChartSummary & { seats: Seat[] };
export type Seller = { userId: string; tickets: number };

export function useTicketOffers(licenseId: string) {
  return useQuery({
    queryKey: queryKeys.productions.offers(licenseId),
    queryFn: async () => apiFetch<TicketDeskOffers>(`/api/bff/productions/${licenseId}/offers`),
  });
}

export function useSeatingCharts(licenseId: string) {
  return useQuery({
    queryKey: queryKeys.productions.charts(licenseId),
    queryFn: async () => (await apiFetch<{ charts: SeatingChart[] }>(`/api/bff/productions/${licenseId}/charts`)).charts,
  });
}

export function useSellerLeaderboard(licenseId: string) {
  return useQuery({
    queryKey: queryKeys.productions.leaderboard(licenseId),
    queryFn: async () => (await apiFetch<{ leaderboard: Seller[] }>(`/api/bff/productions/${licenseId}/ticket-leaderboard`)).leaderboard,
  });
}
