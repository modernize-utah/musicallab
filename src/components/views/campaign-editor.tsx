"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { PERK_TYPES, PERK_LABELS, type PerkType } from "@/lib/campaign";
import { formatCents } from "@/lib/plan";
import { workflowLabel } from "@/lib/lab-project";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageContainer, PageHeader } from "@/components/common/page";
import { queryKeys } from "@/lib/query-keys";

type CampaignView = {
  canManage: boolean;
  canReconcile: boolean;
  canOpenDemo: boolean;
  workflowPhase: string;
  catalogStatus: string;
  paidCents: number;
  campaign: { story: string; goalCents: number; status: string; providersConfirmed: boolean } | null;
  packages: Array<{ id: string; name: string; priceCents: number; perks: Array<{ perkType: string; quantity: number }> }>;
  pledged: Array<{ id: string; packageId: string; amountCents: number; status: string }>;
};

export function CampaignEditor({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const campaign = useQuery({
    queryKey: queryKeys.labProjects.campaign(projectId),
    queryFn: async () => apiFetch<{ campaign: CampaignView }>(`/api/bff/lab-projects/${projectId}/campaign`),
  });
  const [story, setStory] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("0");
  const [inventory, setInventory] = useState("1");
  const [perks, setPerks] = useState<Record<PerkType, string>>({
    sponsorship_productions: "0",
    tickets: "0",
    early_demos: "0",
    cast_recording: "0",
    backstage: "0",
    qa_session: "0",
  });
  const [references, setReferences] = useState<Record<string, string>>({});
  const current = campaign.data?.campaign;
  const storyValue = story ?? current?.campaign?.story ?? "";
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.labProjects.campaign(projectId) });
  };
  const saveStory = useMutation({
    mutationFn: async () =>
      apiFetch(`/api/bff/lab-projects/${projectId}/campaign`, { method: "PUT", body: { story: storyValue } }),
    onSuccess: refresh,
  });
  const addPackage = useMutation({
    mutationFn: async () =>
      apiFetch(`/api/bff/lab-projects/${projectId}/campaign/packages`, { method: "POST", body: {
            name,
            priceCents: Math.round(Number(price) * 100),
            inventory: Number(inventory),
            perks: PERK_TYPES.flatMap((type) => {
              const quantity = Number(perks[type]);
              return quantity > 0 ? [{ type, quantity }] : [];
            }),
          } }),
    onSuccess: async () => {
      setName("");
      await refresh();
    },
  });
  const publish = useMutation({
    mutationFn: async () => apiFetch(`/api/bff/lab-projects/${projectId}/campaign/publish`, { method: "POST" }),
    onSuccess: refresh,
  });
  const confirm = useMutation({
    mutationFn: async () => apiFetch(`/api/bff/lab-projects/${projectId}/campaign/confirm-providers`, { method: "POST" }),
    onSuccess: refresh,
  });
  const openDemo = useMutation({
    mutationFn: async () => apiFetch(`/api/bff/lab-projects/${projectId}/campaign/open-demo`, { method: "POST" }),
    onSuccess: refresh,
  });
  const recordPaid = useMutation({
    mutationFn: async (id: string) =>
      apiFetch(`/api/bff/staff/contributions/${id}/paid`, { method: "POST", body: { reference: references[id] ?? "" } }),
    onSuccess: refresh,
  });
  const error = campaign.error ?? saveStory.error ?? addPackage.error ?? publish.error ?? confirm.error ?? openDemo.error ?? recordPaid.error;

  return (
    <PageContainer>
      <div className="space-y-1">
        <PageHeader title="Campaign" />
        <p className="text-sm">
          <Link className="underline underline-offset-4" href={`/app/lab-projects/${projectId}`}>
            Lab project
          </Link>
        </p>
      </div>
      {campaign.isPending ? <p className="text-sm text-muted-foreground">Loading campaign…</p> : null}
      {error ? <p role="alert">{error.message}</p> : null}
      {current ? (
        <>
          <p>{workflowLabel(current.workflowPhase)}</p>
          <p>Raised {formatCents(current.paidCents)}</p>
          {current.campaign ? <p>Goal {formatCents(current.campaign.goalCents)}</p> : null}
          <ul className="flex flex-col gap-2">
            {current.packages.map((pkg) => (
              <li key={pkg.id}>
                {pkg.name} {formatCents(pkg.priceCents)}
              </li>
            ))}
          </ul>
          {current.canManage ? (
            <>
              <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  saveStory.mutate();
                }}
              >
                <Label htmlFor="story">Story</Label>
                <textarea id="story" className="min-h-24 rounded-md border bg-background px-3 py-2 text-sm" value={storyValue} onChange={(event) => setStory(event.target.value)} />
                <Button type="submit" disabled={saveStory.isPending}>
                  Save story
                </Button>
              </form>
              <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  addPackage.mutate();
                }}
              >
                <Label htmlFor="package-name">Package name</Label>
                <Input id="package-name" value={name} onChange={(event) => setName(event.target.value)} />
                <Label htmlFor="price">Price (USD)</Label>
                <Input id="price" type="number" min={0} step="0.01" inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} />
                <Label htmlFor="inventory">Inventory</Label>
                <Input id="inventory" type="number" min={1} step={1} value={inventory} onChange={(event) => setInventory(event.target.value)} />
                {PERK_TYPES.map((type) => (
                  <div key={type} className="flex flex-col gap-2">
                    <Label htmlFor={type}>{PERK_LABELS[type]}</Label>
                    <Input id={type} type="number" min={0} step={1} value={perks[type]} onChange={(event) => setPerks({ ...perks, [type]: event.target.value })} />
                  </div>
                ))}
                <Button type="submit" disabled={addPackage.isPending || !name.trim()}>
                  Add package
                </Button>
              </form>
              <Button type="button" disabled={publish.isPending} onClick={() => publish.mutate()}>
                Publish
              </Button>
              <Button type="button" disabled={confirm.isPending} onClick={() => confirm.mutate()}>
                Confirm providers
              </Button>
              <Button type="button" disabled={!current.canOpenDemo || openDemo.isPending} onClick={() => openDemo.mutate()}>
                Open demo creation
              </Button>
            </>
          ) : null}
          {current.canReconcile ? (
            <section aria-label="Manual Zeffy confirmation" className="space-y-3">
              <h2 className="text-base font-medium">Manual Zeffy confirmation</h2>
              {current.pledged.filter((row) => row.status === "pledged").map((row) => (
                <form
                  key={row.id}
                  className="flex flex-col gap-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    recordPaid.mutate(row.id);
                  }}
                >
                  <p>{formatCents(row.amountCents)} pledged</p>
                  <Label htmlFor={`reference-${row.id}`}>Reference</Label>
                  <Input id={`reference-${row.id}`} value={references[row.id] ?? ""} onChange={(event) => setReferences({ ...references, [row.id]: event.target.value })} />
                  <Button type="submit" disabled={recordPaid.isPending}>
                    Record paid
                  </Button>
                </form>
              ))}
            </section>
          ) : null}
        </>
      ) : null}
    </PageContainer>
  );
}
