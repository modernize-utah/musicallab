"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { readJson } from "@/lib/api";
import { catalogLabel } from "@/lib/lab-project";
import { formatCents } from "@/lib/plan";

type Terms = {
  id: string;
  versionId: string;
  kind: "beta" | "final";
  licensePriceCents: number;
  restrictions: string;
  minProductions: number | null;
  maxProductions: number | null;
  ownerConfirmed: boolean;
  pmConfirmed: boolean;
};

type Desk = {
  publicAvailable: boolean;
  catalogStatus: string;
  slug: string;
  confirmAs: "owner" | "project_manager" | "both" | null;
  versions: Array<{ id: string; number: number; label: string }>;
  terms: Terms[];
};

export function TermsDesk({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const desk = useQuery({
    queryKey: ["lab-terms", projectId],
    queryFn: async () => {
      const body = await readJson<{ desk: Desk }>(await fetch(`/api/bff/lab-projects/${projectId}/terms`));
      return body.desk;
    },
  });
  const [versionId, setVersionId] = useState("");

  function refresh() {
    return queryClient.invalidateQueries({ queryKey: ["lab-terms", projectId] });
  }

  if (desk.isLoading) return <p className="text-sm text-muted">Loading terms…</p>;
  if (!desk.data) return <p className="text-sm text-danger">These terms are unavailable.</p>;
  const data = desk.data;
  const selected = data.versions.find((version) => version.id === versionId) ?? data.versions.at(-1) ?? null;
  const saved = data.terms.find((terms) => terms.versionId === selected?.id) ?? null;

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-3xl font-semibold">Terms</h1>
        <p className="mt-2 text-sm text-muted">{catalogLabel(data.catalogStatus)}</p>
        {saved ? <p className="mt-2 text-sm">License price {formatCents(saved.licensePriceCents)}</p> : null}
        <p className="mt-2 text-sm">{saved?.ownerConfirmed ? "Owner confirmed" : "Owner has not confirmed"}</p>
        <p className="text-sm">{saved?.pmConfirmed ? "Project manager confirmed" : "Project manager has not confirmed"}</p>
        {data.publicAvailable ? <p className="mt-2 text-sm">This show is listed publicly.</p> : null}
      </div>
      {selected ? (
        <div className="grid gap-2">
          <Label htmlFor="version">Version</Label>
          <select
            id="version"
            className="h-8 max-w-xl rounded-lg border border-input bg-transparent px-2 text-sm"
            value={selected.id}
            onChange={(event) => setVersionId(event.target.value)}
          >
            {data.versions.map((version) => (
              <option key={version.id} value={version.id}>
                Version {version.number}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <p className="text-sm text-muted">Snapshot a version before writing terms.</p>
      )}
      {selected ? (
        <TermsForm
          key={`${selected.id}:${saved?.licensePriceCents ?? "new"}:${saved?.ownerConfirmed}:${saved?.pmConfirmed}:${saved?.restrictions}`}
          projectId={projectId}
          versionId={selected.id}
          saved={saved}
          onSaved={refresh}
        />
      ) : null}
      {saved && (data.confirmAs === "owner" || data.confirmAs === "both") && !saved.ownerConfirmed ? (
        <Confirm projectId={projectId} termsId={saved.id} label="Confirm as owner" onSaved={refresh} />
      ) : null}
      {saved && (data.confirmAs === "project_manager" || data.confirmAs === "both") && !saved.pmConfirmed ? (
        <Confirm projectId={projectId} termsId={saved.id} label="Confirm as project manager" onSaved={refresh} />
      ) : null}
      {!data.publicAvailable && (data.confirmAs === "owner" || data.confirmAs === "project_manager" || data.confirmAs === "both") ? (
        <ListPublicly projectId={projectId} onSaved={refresh} />
      ) : null}
    </div>
  );
}

function TermsForm({
  projectId,
  versionId,
  saved,
  onSaved,
}: {
  projectId: string;
  versionId: string;
  saved: Terms | null;
  onSaved: () => Promise<void>;
}) {
  const [kind, setKind] = useState(saved?.kind ?? "beta");
  const [price, setPrice] = useState(saved ? String(saved.licensePriceCents) : "");
  const [restrictions, setRestrictions] = useState(saved?.restrictions ?? "");
  const [minProductions, setMinProductions] = useState(saved?.minProductions?.toString() ?? "1");
  const [maxProductions, setMaxProductions] = useState(saved?.maxProductions?.toString() ?? "1");
  const save = useMutation({
    mutationFn: async () =>
      readJson(
        await fetch(`/api/bff/lab-projects/${projectId}/versions/${versionId}/terms`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            kind,
            licensePriceCents: price === "" ? undefined : Number(price),
            restrictions,
            minProductions: kind === "beta" ? Number(minProductions) : null,
            maxProductions: kind === "beta" ? Number(maxProductions) : null,
          }),
        }),
      ),
    onSuccess: () => onSaved(),
  });

  return (
    <form
      className="grid max-w-xl gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor="kind">Kind</Label>
        <select id="kind" className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm" value={kind} onChange={(event) => setKind(event.target.value as "beta" | "final")}>
          <option value="beta">Beta</option>
          <option value="final">Final</option>
        </select>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="price">License price in cents</Label>
        <Input id="price" inputMode="numeric" value={price} onChange={(event) => setPrice(event.target.value)} />
        {kind === "beta" ? <p className="text-sm text-muted">A beta license is free.</p> : null}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="restrictions">Restrictions</Label>
        <Textarea id="restrictions" value={restrictions} onChange={(event) => setRestrictions(event.target.value)} />
      </div>
      {kind === "beta" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="min-productions">Minimum productions</Label>
            <Input id="min-productions" inputMode="numeric" value={minProductions} onChange={(event) => setMinProductions(event.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="max-productions">Maximum productions</Label>
            <Input id="max-productions" inputMode="numeric" value={maxProductions} onChange={(event) => setMaxProductions(event.target.value)} />
          </div>
        </div>
      ) : null}
      {save.error ? <p className="text-sm text-danger">{save.error.message}</p> : null}
      <Button type="submit">Save terms</Button>
    </form>
  );
}

function Confirm({ projectId, termsId, label, onSaved }: { projectId: string; termsId: string; label: string; onSaved: () => Promise<void> }) {
  const confirm = useMutation({
    mutationFn: async () => readJson(await fetch(`/api/bff/lab-projects/${projectId}/terms/${termsId}/confirm`, { method: "POST" })),
    onSuccess: () => onSaved(),
  });
  return (
    <div className="grid gap-2">
      {confirm.error ? <p className="text-sm text-danger">{confirm.error.message}</p> : null}
      <Button type="button" onClick={() => confirm.mutate()}>
        {label}
      </Button>
    </div>
  );
}

function ListPublicly({ projectId, onSaved }: { projectId: string; onSaved: () => Promise<void> }) {
  const list = useMutation({
    mutationFn: async () =>
      readJson(
        await fetch(`/api/bff/lab-projects/${projectId}/public`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ publicAvailable: true }),
        }),
      ),
    onSuccess: () => onSaved(),
  });
  return (
    <Button type="button" onClick={() => list.mutate()}>
      List publicly
    </Button>
  );
}
