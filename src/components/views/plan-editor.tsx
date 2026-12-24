"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import { formatCents, FULFILLMENTS, lineCash, MILESTONE_KINDS, NEED_CATEGORIES, type Fulfillment, type MilestoneKind, type NeedCategory } from "@/lib/plan";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { FormError } from "@/components/common/form-field";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { NativeSelect } from "@/components/common/native-select";
import { FormReveal } from "@/components/common/form-reveal";
import { UnsavedDraftNotice } from "@/components/common/unsaved-draft";
import { queryKeys } from "@/lib/query-keys";
import { useLabPlan } from "@/hooks/use-lab-project";

export function PlanEditor({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const plan = useLabPlan(projectId);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<NeedCategory>("writing");
  const [fulfillment, setFulfillment] = useState<Fulfillment>("owner");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("");
  const [rate, setRate] = useState("0");
  const [rateError, setRateError] = useState<string | null>(null);
  const rateRef = useRef<HTMLInputElement>(null);
  const [countsAsCash, setCountsAsCash] = useState(false);
  const [provider, setProvider] = useState("");
  const [milestoneTitle, setMilestoneTitle] = useState("");
  const [kind, setKind] = useState<MilestoneKind>("general");
  const [needOpen, setNeedOpen] = useState(false);
  const [milestoneOpen, setMilestoneOpen] = useState(false);
  const current = plan.data;
  const draftDirty = Boolean(
    title.trim() ||
      unit.trim() ||
      provider.trim() ||
      milestoneTitle.trim() ||
      quantity !== "1" ||
      rate !== "0" ||
      countsAsCash ||
      category !== "writing" ||
      fulfillment !== "owner" ||
      kind !== "general",
  );
  const addNeed = useMutation({
    mutationFn: async () =>
      apiFetch(`/api/bff/lab-projects/${projectId}/needs`, { method: "POST", body: {
            title,
            category,
            fulfillment,
            quantity: Number(quantity),
            unit,
            rateCents: Math.round(Number(rate) * 100),
            countsAsCash,
            providerUserId: provider.trim() || null,
          } }),
    onSuccess: async () => {
      setTitle("");
      await queryClient.invalidateQueries({ queryKey: queryKeys.labProjects.plan(projectId) });
    },
  });
  const addMilestone = useMutation({
    mutationFn: async () =>
      apiFetch(`/api/bff/lab-projects/${projectId}/milestones`, { method: "POST", body: { title: milestoneTitle, kind } }),
    onSuccess: async () => {
      setMilestoneTitle("");
      await queryClient.invalidateQueries({ queryKey: queryKeys.labProjects.plan(projectId) });
    },
  });
  return (
    <PageContainer>
      <div className="space-y-1">
        <PageHeader title="Plan" description="Needs and milestones. Cash to raise is the saved plan total." />
        <p className="text-sm">
          <Link className="underline underline-offset-4" href={`/app/lab-projects/${projectId}`}>
            Lab project
          </Link>
        </p>
      </div>
      <UnsavedDraftNotice dirty={Boolean(current?.canEdit) && draftDirty} />
      {plan.isPending ? <LoadingState label="Loading plan…" /> : null}
      {plan.error ? <ErrorState error={plan.error} retry={() => void plan.refetch()} /> : null}
      {current ? (
        <>
          <p>Estimate {formatCents(current.estimateCents)}</p>
          <p>Cash to raise {formatCents(current.cashGoalCents)}</p>
          <PageSection title="Needs" description="Owner work adds nothing to cash. Paid work always does. Staff and volunteer work count only when marked as cash.">
            {current.needs.length === 0 ? <EmptyState title="No needs yet." /> : null}
            <ul className="flex flex-col gap-2">
              {current.needs.map((need) => (
                <li key={need.id}>
                  {need.title} {need.fulfillment} Cash {formatCents(lineCash(need))}
                </li>
              ))}
            </ul>
          {current.canEdit ? (
            <FormReveal label="Add a need" open={needOpen} onOpen={() => setNeedOpen(true)}>
            <form
              noValidate
              className="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                const value = Number(rate);
                if (!Number.isFinite(value) || value < 0) {
                  setRateError("Enter a rate of zero or more.");
                  rateRef.current?.focus();
                  return;
                }
                setRateError(null);
                addNeed.mutate();
              }}
            >
              <Label htmlFor="need-title">Need title</Label>
              <Input id="need-title" value={title} onChange={(event) => setTitle(event.target.value)} />
              <Label htmlFor="category">Category</Label>
              <NativeSelect id="category" value={category} onChange={(event) => setCategory(event.target.value as NeedCategory)}>
                {NEED_CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </NativeSelect>
              <Label htmlFor="fulfillment">Fulfillment</Label>
              <NativeSelect id="fulfillment" value={fulfillment} onChange={(event) => setFulfillment(event.target.value as Fulfillment)}>
                {FULFILLMENTS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </NativeSelect>
              <Label htmlFor="quantity">Quantity</Label>
              <Input id="quantity" type="number" min={0} step="any" inputMode="decimal" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
              <Label htmlFor="unit">Unit</Label>
              <Input id="unit" value={unit} onChange={(event) => setUnit(event.target.value)} />
              <Label htmlFor="rate">Rate (USD)</Label>
              <Input
                ref={rateRef}
                id="rate"
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                aria-invalid={rateError ? true : undefined}
                aria-describedby={rateError ? "rate-error" : undefined}
                value={rate}
                onChange={(event) => setRate(event.target.value)}
              />
              {rateError ? (
                <p id="rate-error" role="alert">
                  {rateError}
                </p>
              ) : null}
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={countsAsCash} onChange={(event) => setCountsAsCash(event.target.checked)} />
                Counts as cash
              </label>
              <Label htmlFor="provider">Provider</Label>
              <Input id="provider" value={provider} onChange={(event) => setProvider(event.target.value)} />
              <FormError error={addNeed.error} />
              <Button type="submit" disabled={addNeed.isPending || !title.trim()}>
                Add need
              </Button>
            </form>
            </FormReveal>
          ) : null}
          </PageSection>
          <PageSection title="Milestones">
            {current.milestones.length === 0 ? <EmptyState title="No milestones yet." /> : null}
            <ul className="flex flex-col gap-2">
              {current.milestones.map((milestone) => (
                <li key={milestone.id}>
                  {milestone.title} {milestone.status}
                </li>
              ))}
            </ul>
            {current.canEdit ? (
              <FormReveal label="Add a milestone" open={milestoneOpen} onOpen={() => setMilestoneOpen(true)}>
              <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  addMilestone.mutate();
                }}
              >
                <Label htmlFor="milestone-title">Milestone title</Label>
                <Input id="milestone-title" value={milestoneTitle} onChange={(event) => setMilestoneTitle(event.target.value)} />
                <Label htmlFor="kind">Kind</Label>
                <NativeSelect id="kind" value={kind} onChange={(event) => setKind(event.target.value as MilestoneKind)}>
                  {MILESTONE_KINDS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </NativeSelect>
                <FormError error={addMilestone.error} />
                <Button type="submit" disabled={addMilestone.isPending || !milestoneTitle.trim()}>
                  Add milestone
                </Button>
              </form>
              </FormReveal>
            ) : null}
          </PageSection>
        </>
      ) : null}
    </PageContainer>
  );
}
