"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { assignCheckout } from "@/lib/checkout";
import { queryKeys } from "@/lib/query-keys";

export type PaymentPurpose = "ticket_order" | "contribution" | "license_fee" | (string & {});
export type PaymentStatus = { status: "paid" | "unpaid"; amountCents: number; reference: string };

export function usePaymentsConfigQuery() {
  return useQuery({
    queryKey: queryKeys.paymentsConfig,
    queryFn: () => apiFetch<{ configured?: boolean }>("/api/bff/payments/config"),
  });
}

/** Whether Zeffy checkout is configured. `undefined` while loading. */
export function usePaymentsConfig() {
  const query = usePaymentsConfigQuery();
  return query.data ? query.data.configured === true : undefined;
}

export function usePaymentStatus(purpose: string, localId: string) {
  return useQuery({
    queryKey: queryKeys.paymentStatus(purpose, localId),
    enabled: Boolean(purpose && localId),
    queryFn: async () =>
      (
        await apiFetch<{ payment: PaymentStatus }>(
          `/api/bff/payments/status?purpose=${encodeURIComponent(purpose)}&localId=${encodeURIComponent(localId)}`,
        )
      ).payment,
  });
}

/** Starts a Zeffy checkout and leaves the page for it. */
export function useCheckout() {
  return useMutation({
    mutationFn: (input: { purpose: PaymentPurpose; localId: string }) =>
      apiFetch<{ url: string }>("/api/bff/payments/checkout", { body: input }),
    onSuccess: ({ url }) => assignCheckout(url),
  });
}
