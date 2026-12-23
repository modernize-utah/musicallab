"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError, FormField } from "@/components/common/form-field";
import { NativeSelect } from "@/components/common/native-select";
import { PageHeader, PublicPage } from "@/components/common/page";
import { EmptyState, LoadingState } from "@/components/common/states";
import { UnsavedDraftNotice } from "@/components/common/unsaved-draft";
import { UnsavedNavigationGuard } from "@/components/common/unsaved-navigation-guard";
import { apiFetch } from "@/lib/api";
import { useCheckout, usePaymentsConfig } from "@/hooks/use-payments";
import { formatCents } from "@/lib/plan";
import { useTicketOffers } from "@/hooks/use-tickets";

type Order = { id: string; totalCents: number; status: string };

export function TicketSale({ licenseId }: { licenseId: string }) {
  const configured = usePaymentsConfig();
  const offers = useTicketOffers(licenseId);
  const [chosen, setChosen] = useState("");
  const [quantity, setQuantity] = useState("2");
  const [referralCode, setReferralCode] = useState("");
  const [discountCode, setDiscountCode] = useState("");
  // The form keeps its values after an order, so only a change from the last placed order is a draft.
  const [placed, setPlaced] = useState({ chosen: "", quantity: "2", referralCode: "", discountCode: "" });
  const list = (offers.data?.offers ?? []).filter((offer) => !offer.chartId);
  const offerId = chosen || list[0]?.id || "";
  const offer = list.find((item) => item.id === offerId);
  const qty = Number(quantity) || 0;
  const previewTotal = offer ? offer.priceCents * qty : null;

  const quote = useMutation({
    mutationFn: async () =>
      (
        await apiFetch<{ totals: { totalCents: number } }>(`/api/bff/productions/${licenseId}/quote`, {
          body: { offerId, quantity: Number(quantity), discountCode: discountCode || undefined },
        })
      ).totals.totalCents,
  });
  const place = useMutation({
    mutationFn: async () =>
      (
        await apiFetch<{ order: Order }>(`/api/bff/productions/${licenseId}/orders`, {
          body: {
            offerId,
            quantity: Number(quantity),
            referralCode: referralCode || undefined,
            discountCode: discountCode || undefined,
          },
        })
      ).order,
    onSuccess: () => setPlaced({ chosen, quantity, referralCode, discountCode }),
  });
  const pay = useCheckout();
  const draftDirty =
    chosen !== placed.chosen ||
    quantity !== placed.quantity ||
    referralCode !== placed.referralCode ||
    discountCode !== placed.discountCode;

  const order = place.data;
  const total = order?.totalCents ?? quote.data ?? previewTotal;

  return (
    <PublicPage size="narrow">
      <UnsavedNavigationGuard />
      <PageHeader title="Buy tickets" description="General admission. This places an unpaid reservation. Payment goes through Zeffy in the next step." />
      <UnsavedDraftNotice dirty={draftDirty} />
      {offers.isPending ? <LoadingState label="Loading offers…" rows={2} /> : null}
      {offers.data && !list.length ? (
        <EmptyState title="No general admission offer" description="Reserved seats are sold from the production buy page." />
      ) : null}
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          quote.mutate();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
          <FormField label="Offer">
            {(field) => (
              <NativeSelect {...field} value={offerId} onChange={(event) => setChosen(event.target.value)}>
                {list.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </NativeSelect>
            )}
          </FormField>
          <FormField label="Quantity">
            {(field) => (
              <Input {...field} type="number" min={1} step={1} required value={quantity} onChange={(event) => setQuantity(event.target.value)} />
            )}
          </FormField>
        </div>
        {offer ? (
          <p className="text-sm text-muted-foreground">
            {offer.name} · {formatCents(offer.priceCents)} each · Quantity {qty}
            {previewTotal !== null ? ` · ${formatCents(previewTotal)} before discount` : ""}
          </p>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Referral code" description="Optional.">
            {(field) => <Input {...field} value={referralCode} onChange={(event) => setReferralCode(event.target.value)} />}
          </FormField>
          <FormField label="Discount code" description="Optional.">
            {(field) => <Input {...field} value={discountCode} onChange={(event) => setDiscountCode(event.target.value)} />}
          </FormField>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="outline" disabled={!offerId || quote.isPending}>
            See total
          </Button>
          <Button type="button" disabled={!offerId || place.isPending} onClick={() => place.mutate()}>
            Place order
          </Button>
        </div>
      </form>
      <FormError error={quote.error ?? place.error ?? pay.error} />
      <div role="status" className="flex flex-col gap-1 text-sm empty:hidden">
        {total !== null ? <p className="text-base font-medium">Total {formatCents(total)}.</p> : null}
        {order ? <p>Order {order.id}</p> : null}
        {order ? <p>{order.status === "awaiting_payment" ? "This order is unpaid." : "The service recorded a payment."}</p> : null}
        {order?.status === "awaiting_payment" ? <p>This is an unpaid reservation. No seat was chosen.</p> : null}
      </div>
      {order && configured ? (
        <Button type="button" className="w-fit" disabled={pay.isPending} onClick={() => pay.mutate({ purpose: "ticket_order", localId: order.id })}>
          Pay with Zeffy
        </Button>
      ) : null}
      {configured === false ? <p className="text-sm text-muted-foreground">Online checkout is unavailable.</p> : null}
    </PublicPage>
  );
}
