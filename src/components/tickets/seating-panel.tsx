"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { PageSection } from "@/components/common/page";
import { apiFetch } from "@/lib/api";
import type { ChartSummary } from "@/hooks/use-tickets";

function seatsFrom(text: string) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((label) => {
      const [section, row, seat] = label.split("-");
      return seat ? { section, row, label } : { section: "", row: "", label };
    });
}

export function SeatingPanel({
  licenseId,
  charts,
  onSaved,
}: {
  licenseId: string;
  charts: ChartSummary[];
  onSaved: (chart: ChartSummary) => Promise<void>;
}) {
  const [name, setName] = useState("House");
  const [labels, setLabels] = useState("");
  const save = useMutation({
    mutationFn: () =>
      apiFetch<{ chart: ChartSummary }>(`/api/bff/productions/${licenseId}/charts`, {
        body: { name, seats: seatsFrom(labels) },
      }),
    onSuccess: async (body) => {
      await onSaved(body.chart);
      toast.success(`Saved ${body.chart.name}`);
    },
  });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <PageSection title="Charts" description="An offer with a chart sells reserved seats.">
        {charts.length ? (
          <ul className="flex flex-col gap-1 text-sm">
            {charts.map((chart) => (
              <li key={chart.id}>{chart.name}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No seating charts yet.</p>
        )}
      </PageSection>
      <PageSection title="New chart">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <FormField label="Chart name">
            {(field) => <Input {...field} required value={name} onChange={(event) => setName(event.target.value)} />}
          </FormField>
          <FormField
            label="Seat labels"
            description="One seat per line. Write Section-Row-Seat, such as Orchestra-A-1, or just a label like A1."
          >
            {(field) => (
              <Textarea {...field} required rows={6} placeholder={"Orchestra-A-1\nOrchestra-A-2"} value={labels} onChange={(event) => setLabels(event.target.value)} />
            )}
          </FormField>
          <FormError error={save.error} />
          <FormStatus message={save.data ? `Seats saved. Chart ${save.data.chart.name}.` : null} />
          <Button type="submit" className="w-fit" disabled={save.isPending}>
            Save seats
          </Button>
        </form>
      </PageSection>
    </div>
  );
}
