"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { NativeSelect } from "@/components/common/native-select";
import { PageSection } from "@/components/common/page";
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
  const create = useMutation({
    mutationFn: () =>
      apiFetch(`/api/bff/productions/${licenseId}/offers`, {
        body: { name, priceCents: Math.round(Number(price) * 100), quantity: Number(quantity), chartId: chartId || null },
      }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: queryKeys.productions.offers(licenseId) });
      toast.success("Offer saved");
    },
  });
  const chartName = (id: string | null | undefined) => charts.find((chart) => chart.id === id)?.name;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <PageSection title="Offers" description="What buyers can choose on the public ticket page.">
        {offers.data?.length ? (
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border text-sm">
            {offers.data.map((offer) => (
              <li key={offer.id} className="flex justify-between gap-3 px-4 py-2">
                <span>
                  {offer.name}
                  {chartName(offer.chartId) ? <span className="text-muted-foreground"> · {chartName(offer.chartId)}</span> : null}
                </span>
                <span className="text-muted-foreground">
                  {formatCents(offer.priceCents)} · {offer.quantity} seats
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No offers yet.</p>
        )}
      </PageSection>
      <PageSection title="New offer" description="Payment goes through Zeffy in the next step.">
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
            <FormField label="Quantity">
              {(field) => (
                <Input {...field} type="number" min={1} step={1} required value={quantity} onChange={(event) => setQuantity(event.target.value)} />
              )}
            </FormField>
          </div>
          <FormField label="Seating chart" description="Leave empty for general admission.">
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
      </PageSection>
    </div>
  );
}
