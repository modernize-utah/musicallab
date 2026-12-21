"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmButton } from "@/components/common/confirm-button";
import { DualConfirmation } from "@/components/common/dual-confirmation";
import { FormError, FormField } from "@/components/common/form-field";
import { NativeSelect } from "@/components/common/native-select";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { UnsavedDraftProvider, useUnsavedField } from "@/components/common/unsaved-draft";
import { apiFetch } from "@/lib/api";
import { listingGaps } from "@/lib/catalog-listing";
import { catalogLabel } from "@/lib/lab-project";
import { formatCents } from "@/lib/plan";
import { queryKeys } from "@/lib/query-keys";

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
  const queryKey = queryKeys.labProjects.terms(projectId);
  const desk = useQuery({
    queryKey,
    queryFn: async () => (await apiFetch<{ desk: Desk }>(`/api/bff/lab-projects/${projectId}/terms`)).desk,
  });
  const [versionId, setVersionId] = useState("");
  const refresh = () => queryClient.invalidateQueries({ queryKey });

  const confirm = useMutation({
    mutationFn: (termsId: string) => apiFetch(`/api/bff/lab-projects/${projectId}/terms/${termsId}/confirm`, { method: "POST" }),
    onSuccess: async () => {
      await refresh();
      toast.success("Terms confirmed");
    },
  });
  const list = useMutation({
    mutationFn: () => apiFetch(`/api/bff/lab-projects/${projectId}/public`, { method: "PUT", body: { publicAvailable: true } }),
    onSuccess: async () => {
      await refresh();
      toast.success("Listed in the public catalog");
    },
  });

  if (desk.isPending) return <LoadingState label="Loading terms…" />;
  if (!desk.data) return <ErrorState error={desk.error ?? new Error("These terms are unavailable.")} />;
  const data = desk.data;
  const selected = data.versions.find((version) => version.id === versionId) ?? data.versions.at(-1) ?? null;
  const saved = data.terms.find((terms) => terms.versionId === selected?.id) ?? null;
  const canOwner = data.confirmAs === "owner" || data.confirmAs === "both";
  const canManager = data.confirmAs === "project_manager" || data.confirmAs === "both";
  const latest = [...data.versions].sort((left, right) => right.number - left.number)[0] ?? null;
  const gaps = listingGaps({
    catalogStatus: data.catalogStatus,
    versions: data.versions,
    terms: data.terms,
  });

  return (
    <PageContainer>
      <PageHeader title="Terms" description={catalogLabel(data.catalogStatus)} />
      <UnsavedDraftProvider>
      {saved ? <p className="text-sm">License price {formatCents(saved.licensePriceCents)}</p> : null}
      {data.publicAvailable ? (
        <p className="text-sm">
          This show is listed publicly.{" "}
          <Link className="underline underline-offset-4" href={`/catalog/${data.slug}`}>
            Open the public page
          </Link>
        </p>
      ) : null}

      {selected ? (
        <>
          <FormField label="Version" className="max-w-xl">
            {(field) => (
              <NativeSelect {...field} value={selected.id} onChange={(event) => setVersionId(event.target.value)}>
                {data.versions.map((version) => (
                  <option key={version.id} value={version.id}>
                    Version {version.number}
                  </option>
                ))}
              </NativeSelect>
            )}
          </FormField>
          <TermsForm
            key={`${selected.id}:${saved?.licensePriceCents ?? "new"}:${saved?.restrictions}`}
            projectId={projectId}
            versionId={selected.id}
            saved={saved}
            onSaved={refresh}
          />
        </>
      ) : (
        <EmptyState title="No version yet" description="Snapshot a version before writing terms." />
      )}

      <PageSection title="Sign-off" description="Both leads confirm the terms before the show can be listed.">
        <DualConfirmation verb="confirmed" owner={saved?.ownerConfirmed ?? false} manager={saved?.pmConfirmed ?? false}>
          {saved && canOwner && !saved.ownerConfirmed ? (
            <Button type="button" disabled={confirm.isPending} onClick={() => confirm.mutate(saved.id)}>
              Confirm as owner
            </Button>
          ) : null}
          {saved && canManager && !saved.pmConfirmed ? (
            <Button type="button" disabled={confirm.isPending} onClick={() => confirm.mutate(saved.id)}>
              Confirm as project manager
            </Button>
          ) : null}
          {!data.publicAvailable && data.confirmAs ? (
            <>
              {gaps.length > 0 ? (
                <ul aria-label="Listing waits" className="flex flex-col gap-1 text-sm">
                  {gaps.map((gap) => (
                    <li key={gap}>{gap}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm">The latest version can be listed.</p>
              )}
              <ConfirmButton
                variant="outline"
                title="List this show publicly?"
                description={
                  latest
                    ? `Producers will see Version ${latest.number} in the public catalog and can request a license under these terms.`
                    : "Producers will see the show in the public catalog and can request a license under these terms."
                }
                confirmLabel="List publicly"
                disabled={list.isPending || gaps.length > 0}
                onConfirm={() => list.mutate()}
              >
                List publicly
              </ConfirmButton>
            </>
          ) : null}
        </DualConfirmation>
        <FormError error={confirm.error ?? list.error} />
      </PageSection>
      </UnsavedDraftProvider>
    </PageContainer>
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
  const [price, setPrice] = useState(saved ? (saved.licensePriceCents / 100).toFixed(2) : "");
  const [restrictions, setRestrictions] = useState(saved?.restrictions ?? "");
  const [minProductions, setMinProductions] = useState(saved?.minProductions?.toString() ?? "1");
  const [maxProductions, setMaxProductions] = useState(saved?.maxProductions?.toString() ?? "1");
  useUnsavedField(
    "terms",
    kind !== (saved?.kind ?? "beta") ||
      price !== (saved ? (saved.licensePriceCents / 100).toFixed(2) : "") ||
      restrictions !== (saved?.restrictions ?? "") ||
      minProductions !== (saved?.minProductions?.toString() ?? "1") ||
      maxProductions !== (saved?.maxProductions?.toString() ?? "1"),
  );
  const save = useMutation({
    mutationFn: () =>
      apiFetch(`/api/bff/lab-projects/${projectId}/versions/${versionId}/terms`, {
        method: "PUT",
        body: {
          kind,
          licensePriceCents: price === "" ? undefined : Math.round(Number(price) * 100),
          restrictions,
          minProductions: kind === "beta" ? Number(minProductions) : null,
          maxProductions: kind === "beta" ? Number(maxProductions) : null,
        },
      }),
    onSuccess: async () => {
      await onSaved();
      toast.success("Terms saved");
    },
  });

  return (
    <form
      className="flex max-w-xl flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <FormField label="Kind">
        {(field) => (
          <NativeSelect {...field} value={kind} onChange={(event) => setKind(event.target.value as "beta" | "final")}>
            <option value="beta">Beta</option>
            <option value="final">Final</option>
          </NativeSelect>
        )}
      </FormField>
      <FormField label="License price (USD)" description={kind === "beta" ? "A beta license is free." : undefined}>
        {(field) => (
          <Input {...field} type="number" min={0} step="0.01" inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} />
        )}
      </FormField>
      <FormField label="Restrictions">
        {(field) => <Textarea {...field} value={restrictions} onChange={(event) => setRestrictions(event.target.value)} />}
      </FormField>
      {kind === "beta" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Minimum productions">
            {(field) => (
              <Input {...field} type="number" min={1} step={1} value={minProductions} onChange={(event) => setMinProductions(event.target.value)} />
            )}
          </FormField>
          <FormField label="Maximum productions">
            {(field) => (
              <Input {...field} type="number" min={1} step={1} value={maxProductions} onChange={(event) => setMaxProductions(event.target.value)} />
            )}
          </FormField>
        </div>
      ) : null}
      <FormError error={save.error} />
      {saved?.ownerConfirmed || saved?.pmConfirmed ? (
        <ConfirmButton
          className="w-fit"
          title="Save these terms?"
          description="Saving clears the owner and project manager confirmations. Listing waits until both confirm the latest terms again."
          confirmLabel="Save terms"
          disabled={save.isPending}
          onConfirm={() => save.mutate()}
        >
          {save.isPending ? "Saving…" : "Save terms"}
        </ConfirmButton>
      ) : (
        <Button type="submit" className="w-fit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save terms"}
        </Button>
      )}
    </form>
  );
}
