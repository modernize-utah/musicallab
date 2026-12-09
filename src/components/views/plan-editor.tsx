"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { readJson } from "@/lib/api";
import { formatCents, FULFILLMENTS, MILESTONE_KINDS, NEED_CATEGORIES, type Fulfillment, type MilestoneKind, type NeedCategory } from "@/lib/plan";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Need = {
  id: string;
  title: string;
  category: NeedCategory;
  fulfillment: Fulfillment;
  quantity: number;
  rateCents: number;
  countsAsCash: boolean;
};

type Plan = {
  canEdit: boolean;
  summary: string;
  cashGoalCents: number;
  estimateCents: number;
  needs: Need[];
  milestones: Array<{ id: string; title: string; kind: string; status: string }>;
};

export function PlanEditor({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const plan = useQuery({
    queryKey: ["lab-plan", projectId],
    queryFn: async () => readJson<{ plan: Plan }>(await fetch(`/api/bff/lab-projects/${projectId}/plan`)),
  });
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<NeedCategory>("writing");
  const [fulfillment, setFulfillment] = useState<Fulfillment>("owner");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("");
  const [rate, setRate] = useState("0");
  const [countsAsCash, setCountsAsCash] = useState(false);
  const [provider, setProvider] = useState("");
  const [milestoneTitle, setMilestoneTitle] = useState("");
  const [kind, setKind] = useState<MilestoneKind>("general");
  const current = plan.data?.plan;
  const addNeed = useMutation({
    mutationFn: async () =>
      readJson(
        await fetch(`/api/bff/lab-projects/${projectId}/needs`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            title,
            category,
            fulfillment,
            quantity: Number(quantity),
            unit,
            rateCents: Number(rate),
            countsAsCash,
            providerUserId: provider.trim() || null,
          }),
        }),
      ),
    onSuccess: async () => {
      setTitle("");
      await queryClient.invalidateQueries({ queryKey: ["lab-plan", projectId] });
    },
  });
  const addMilestone = useMutation({
    mutationFn: async () =>
      readJson(
        await fetch(`/api/bff/lab-projects/${projectId}/milestones`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ title: milestoneTitle, kind }),
        }),
      ),
    onSuccess: async () => {
      setMilestoneTitle("");
      await queryClient.invalidateQueries({ queryKey: ["lab-plan", projectId] });
    },
  });
  const error = plan.error ?? addNeed.error ?? addMilestone.error;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Plan</h1>
        <p className="text-sm">
          <Link className="underline underline-offset-4" href={`/app/lab-projects/${projectId}`}>
            Lab project
          </Link>
        </p>
      </div>
      {plan.isPending ? <p className="text-sm text-muted-foreground">Loading plan…</p> : null}
      {error ? <p role="alert">{error.message}</p> : null}
      {current ? (
        <>
          <p>Estimate {formatCents(current.estimateCents)}</p>
          <p>Cash to raise {formatCents(current.cashGoalCents)}</p>
          <section aria-label="Needs" className="space-y-2">
            <h2 className="text-base font-medium">Needs</h2>
            {current.needs.length === 0 ? <p className="text-sm text-muted-foreground">No needs yet.</p> : null}
            <ul className="flex flex-col gap-2">
              {current.needs.map((need) => (
                <li key={need.id}>
                  {need.title} {need.fulfillment}
                </li>
              ))}
            </ul>
          </section>
          {current.canEdit ? (
            <form
              className="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                addNeed.mutate();
              }}
            >
              <Label htmlFor="need-title">Need title</Label>
              <Input id="need-title" value={title} onChange={(event) => setTitle(event.target.value)} />
              <Label htmlFor="category">Category</Label>
              <select id="category" className="h-9 rounded-md border bg-background px-3 text-sm" value={category} onChange={(event) => setCategory(event.target.value as NeedCategory)}>
                {NEED_CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <Label htmlFor="fulfillment">Fulfillment</Label>
              <select id="fulfillment" className="h-9 rounded-md border bg-background px-3 text-sm" value={fulfillment} onChange={(event) => setFulfillment(event.target.value as Fulfillment)}>
                {FULFILLMENTS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <Label htmlFor="quantity">Quantity</Label>
              <Input id="quantity" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
              <Label htmlFor="unit">Unit</Label>
              <Input id="unit" value={unit} onChange={(event) => setUnit(event.target.value)} />
              <Label htmlFor="rate">Rate</Label>
              <Input id="rate" value={rate} onChange={(event) => setRate(event.target.value)} />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={countsAsCash} onChange={(event) => setCountsAsCash(event.target.checked)} />
                Counts as cash
              </label>
              <Label htmlFor="provider">Provider</Label>
              <Input id="provider" value={provider} onChange={(event) => setProvider(event.target.value)} />
              <Button type="submit" disabled={addNeed.isPending || !title.trim()}>
                Add need
              </Button>
            </form>
          ) : null}
          <section aria-label="Milestones" className="space-y-2">
            <h2 className="text-base font-medium">Milestones</h2>
            <ul className="flex flex-col gap-2">
              {current.milestones.map((milestone) => (
                <li key={milestone.id}>
                  {milestone.title} {milestone.status}
                </li>
              ))}
            </ul>
            {current.canEdit ? (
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
                <select id="kind" className="h-9 rounded-md border bg-background px-3 text-sm" value={kind} onChange={(event) => setKind(event.target.value as MilestoneKind)}>
                  {MILESTONE_KINDS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                <Button type="submit" disabled={addMilestone.isPending || !milestoneTitle.trim()}>
                  Add milestone
                </Button>
              </form>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  );
}
