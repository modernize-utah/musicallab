"use client";

import { useMutation } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { PageSection } from "@/components/common/page";
import { FormReveal } from "@/components/common/form-reveal";
import { useUnsavedField } from "@/components/common/unsaved-draft";
import { apiFetch } from "@/lib/api";
import type { ChartSummary } from "@/hooks/use-tickets";

export function seatsFrom(text: string) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((label) => {
      const [section, row, seat] = label.split("-");
      return seat ? { section, row, label } : { section: "", row: "", label };
    });
}

export function chartProblem(labels: string) {
  const seats = seatsFrom(labels);
  if (!seats.length) return "A chart needs at least one seat";
  const seen = new Set<string>();
  for (const seat of seats) {
    if (seen.has(seat.label)) return "Two seats cannot share a label";
    seen.add(seat.label);
  }
  return null;
}

export function SeatingPanel({
  licenseId,
  charts,
  canManage,
  onSaved,
}: {
  licenseId: string;
  charts: ChartSummary[];
  canManage: boolean;
  onSaved: (chart: ChartSummary) => Promise<void>;
}) {
  const [name, setName] = useState("House");
  const [labels, setLabels] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  // The form keeps its values after a save, so only a change from the last saved chart is a draft.
  const [savedChart, setSavedChart] = useState({ name: "House", labels: "" });
  const [open, setOpen] = useState(false);
  useUnsavedField("chart", canManage && (name !== savedChart.name || labels !== savedChart.labels));
  const preview = useMemo(() => seatsFrom(labels), [labels]);
  const save = useMutation({
    mutationFn: () =>
      apiFetch<{ chart: ChartSummary }>(`/api/bff/productions/${licenseId}/charts`, {
        body: { name, seats: seatsFrom(labels) },
      }),
    onSuccess: async (body) => {
      setSavedChart({ name, labels });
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
          <p className="text-sm text-muted-foreground">No seating charts yet. Paste seat labels to create the first chart.</p>
        )}
      </PageSection>
      <PageSection title="New chart" description="Preview the seats, then save. Duplicate labels stay on this form.">
        {canManage ? (
          <FormReveal label="Add a chart" open={open} onOpen={() => setOpen(true)}>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              const problem = chartProblem(labels);
              setFormError(problem);
              if (problem) return;
              save.mutate();
            }}
          >
            <FormField label="Chart name">
              {(field) => <Input {...field} required value={name} onChange={(event) => setName(event.target.value)} />}
            </FormField>
            <FormField
              label="Seat labels"
              description="One seat per line. Write Section-Row-Seat, such as Orchestra-A-1, or just a label like A1."
              error={formError}
            >
              {(field) => (
                <Textarea
                  {...field}
                  required
                  rows={6}
                  placeholder={"Orchestra-A-1\nOrchestra-A-2"}
                  value={labels}
                  onChange={(event) => {
                    setLabels(event.target.value);
                    setFormError(null);
                  }}
                />
              )}
            </FormField>
            {preview.length ? (
              <div>
                <p className="mb-2 text-sm font-medium">Seats that would be created</p>
                <ul className="flex flex-col gap-1 text-sm">
                  {preview.map((seat, index) => (
                    <li key={`${seat.label}-${index}`}>{seat.label}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <FormError error={save.error} />
            <FormStatus message={save.data ? `Seats saved. Chart ${save.data.chart.name}.` : null} />
            <Button type="submit" className="w-fit" disabled={save.isPending}>
              Save seats
            </Button>
          </form>
          </FormReveal>
        ) : (
          <p className="text-sm text-muted-foreground">Only production staff can save a seating chart.</p>
        )}
      </PageSection>
    </div>
  );
}
