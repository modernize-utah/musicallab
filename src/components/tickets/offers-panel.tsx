"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { NativeSelect } from "@/components/common/native-select";
import { PageSection } from "@/components/common/page";
import { LoadingState } from "@/components/common/states";
import { FormReveal } from "@/components/common/form-reveal";
import { useUnsavedField } from "@/components/common/unsaved-draft";
import { apiFetch } from "@/lib/api";
import { formatCents } from "@/lib/plan";
import { queryKeys } from "@/lib/query-keys";
import { useTicketOffers, type ChartSummary } from "@/hooks/use-tickets";

export function OffersPanel({
  licenseId,
  charts,
  chartId,
  onChartChange,
}: {
  licenseId: string;
  charts: ChartSummary[];
  chartId: string;
  onChartChange: (chartId: string) => void;
}) {
  const client = useQueryClient();
  const offers = useTicketOffers(licenseId);
  const [name, setName] = useState("Adult");
  const [price, setPrice] = useState("10.00");
  const [quantity, setQuantity] = useState("10");
  // Values stay in the form after an offer is added, so only a change from the last saved offer is a draft.
  const [saved, setSaved] = useState({ name: "Adult", price: "10.00", quantity: "10" });
  const [open, setOpen] = useState(false);
  useUnsavedField("offer", name !== saved.name || price !== saved.price || quantity !== saved.quantity);
  const create = useMutation({
    mutationFn: () =>
      apiFetch(`/api/bff/productions/${licenseId}/offers`, {
        body: { name, priceCents: Math.round(Number(price) * 100), quantity: Number(quantity), chartId: chartId || null },
      }),
    onSuccess: async () => {
      setSaved({ name, price, quantity });
      await client.invalidateQueries({ queryKey: queryKeys.productions.offers(licenseId) });
      toast.success("Offer saved");
    },
  });
  const chartName = (id: string | null | undefined) => charts.find((chart) => chart.id === id)?.name;
  const list = offers.data?.offers ?? [];
  const canManage = offers.data?.canManage === true;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <PageSection title="Offers" description="Each offer has a fixed ticket limit. Remaining is that limit minus held and sold tickets.">
        {offers.isPending ? <LoadingState label="Loading offers…" rows={2} /> : null}
        {list.length ? (
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border text-sm">
            {list.map((offer) => (
              <li key={offer.id} className="flex flex-col gap-1 px-4 py-2 sm:flex-row sm:justify-between">
                <span>
                  {offer.name}
                  {chartName(offer.chartId) ? <span className="text-muted-foreground"> · {chartName(offer.chartId)}</span> : <span className="text-muted-foreground"> · General admission</span>}
                </span>
                <span className="text-muted-foreground">
                  {formatCents(offer.priceCents)} · Limit {offer.limit ?? offer.quantity} · Remaining {offer.remaining ?? offer.quantity} · Held {offer.held ?? 0} · Sold {offer.sold ?? 0}
                </span>
              </li>
            ))}
          </ul>
        ) : offers.isPending ? null : (
          <p className="text-sm text-muted-foreground">No offers yet. Add an offer so buyers can place an unpaid reservation.</p>
        )}
      </PageSection>
      <PageSection title="New offer" description="Payment goes through Zeffy in the next step. A seating chart is optional.">
        {offers.isPending ? null : canManage ? (
          <FormReveal label="Add an offer" open={open} onOpen={() => setOpen(true)}>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              create.mutate();
            }}
          >
            <FormField label="Offer name">
              {(field) => <Input {...field} required value={name} onChange={(event) => setName(event.target.value)} />}
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Price (USD)">
                {(field) => (
                  <Input {...field} type="number" min={0} step="0.01" inputMode="decimal" required value={price} onChange={(event) => setPrice(event.target.value)} />
                )}
              </FormField>
              <FormField label="Ticket limit" description="A fixed cap, not live inventory.">
                {(field) => (
                  <Input {...field} type="number" min={1} step={1} required value={quantity} onChange={(event) => setQuantity(event.target.value)} />
                )}
              </FormField>
            </div>
            <FormField label="Seating chart" description="Optional. Leave empty for general admission. Attach a chart only after seats are saved.">
              {(field) => (
                <NativeSelect {...field} value={chartId} onChange={(event) => onChartChange(event.target.value)}>
                  <option value="">General admission</option>
                  {charts.map((chart) => (
                    <option key={chart.id} value={chart.id}>
                      {chart.name}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </FormField>
            <FormError error={create.error} />
            <FormStatus message={create.isSuccess ? "Offer saved. Payment goes through Zeffy in the next step." : null} />
            <Button type="submit" className="w-fit" disabled={create.isPending}>
              Add offer
            </Button>
          </form>
          </FormReveal>
        ) : (
          <p className="text-sm text-muted-foreground">Only production staff can add offers. You can still buy tickets and share a referral code you were given.</p>
        )}
      </PageSection>
    </div>
  );
}
