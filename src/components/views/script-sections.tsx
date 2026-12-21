"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { CREDIT_KINDS, creditLabels, type CreditKind } from "@/lib/script";
import { NoteThread } from "@/components/views/note-thread";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/common/confirm-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/common/native-select";
import { FormError } from "@/components/common/form-field";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { UnsavedDraftBoundary, useUnsavedField } from "@/components/common/unsaved-draft";
import { queryKeys } from "@/lib/query-keys";

type Credit = { id: string; kind: CreditKind; name: string; detail: string };
type Named = { id: string; name: string; description: string };

function NamedSection({
  projectId,
  canWrite,
  title,
  empty,
  label,
  collection,
  singular,
}: {
  projectId: string;
  canWrite: boolean;
  title: string;
  empty: string;
  label: string;
  collection: "characters" | "ensembles" | "locations";
  singular: string;
}) {
  const queryClient = useQueryClient();
  const rows = useQuery({
    queryKey: queryKeys.labProjects.collection(collection, projectId),
    queryFn: async () => apiFetch<Record<string, Named[]>>(`/api/bff/lab-projects/${projectId}/${collection}`),
  });
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const items = rows.data?.[collection] ?? [];
  const editingItem = items.find((item) => item.id === editing);
  useUnsavedField(
    collection,
    canWrite &&
      (editingItem
        ? name !== editingItem.name || description !== editingItem.description
        : Boolean(name.trim() || description.trim())),
  );
  const save = useMutation({
    mutationFn: async () => {
      const path = editing
        ? `/api/bff/lab-projects/${projectId}/${collection}/${editing}`
        : `/api/bff/lab-projects/${projectId}/${collection}`;
      return apiFetch(path, { method: editing ? "PATCH" : "POST", body: { name, description } });
    },
    onSuccess: () => {
      setName("");
      setDescription("");
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.labProjects.collection(collection, projectId) });
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/bff/lab-projects/${projectId}/${collection}/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.labProjects.collection(collection, projectId) });
    },
  });
  return (
    <section aria-label={title} className="space-y-3">
      <h2 className="text-base font-medium">{title}</h2>
      {rows.isPending ? <LoadingState label={`Loading ${title.toLowerCase()}…`} /> : null}
      {rows.error ? <ErrorState error={rows.error} retry={() => void rows.refetch()} /> : null}
      <FormError error={save.error} />
      <FormError error={remove.error} />
      {rows.data && items.length === 0 ? <EmptyState title={empty} /> : null}
      {items.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.id}>
              <p>{item.name}</p>
              {collection === "characters" || collection === "ensembles" ? (
                <NoteThread
                  projectId={projectId}
                  targetType={collection === "characters" ? "character" : "ensemble"}
                  targetId={item.id}
                  label={`Note for ${item.name}`}
                />
              ) : null}
              {item.description ? <p className="text-sm text-muted-foreground">{item.description}</p> : null}
              {canWrite ? (
                <div className="mt-1 flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditing(item.id);
                      setName(item.name);
                      setDescription(item.description);
                    }}
                  >
                    Edit {item.name}
                  </Button>
                  <ConfirmButton
                    variant="outline"
                    size="sm"
                    destructive
                    title={`Delete ${item.name}?`}
                    description={`${item.name} stays if it is still used in a scene or song. Otherwise it is removed from the script.`}
                    confirmLabel="Delete"
                    disabled={remove.isPending}
                    onConfirm={() => remove.mutate(item.id)}
                  >
                    Delete {item.name}
                  </ConfirmButton>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {canWrite ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${singular}-name`}>{label}</Label>
            <Input id={`${singular}-name`} value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${singular}-description`}>Description</Label>
            <Textarea id={`${singular}-description`} value={description} onChange={(event) => setDescription(event.target.value)} />
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={save.isPending || !name.trim()}>
              {editing ? `Save ${singular}` : `Add ${singular}`}
            </Button>
            {editing ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setEditing(null);
                  setName("");
                  setDescription("");
                }}
              >
                Cancel
              </Button>
            ) : null}
          </div>
        </form>
      ) : null}
    </section>
  );
}

export function ScriptSections({ projectId, canWrite }: { projectId: string; canWrite: boolean }) {
  const queryClient = useQueryClient();
  const credits = useQuery({
    queryKey: queryKeys.labProjects.credits(projectId),
    queryFn: async () => apiFetch<{ credits: Credit[] }>(`/api/bff/lab-projects/${projectId}/credits`),
  });
  const [kind, setKind] = useState<CreditKind>("book");
  const [name, setName] = useState("");
  const [detail, setDetail] = useState("");
  const add = useMutation({
    mutationFn: async () =>
      apiFetch(`/api/bff/lab-projects/${projectId}/credits`, { method: "POST", body: { kind, name, detail } }),
    onSuccess: () => {
      setName("");
      setDetail("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.labProjects.credits(projectId) });
    },
  });

  return (
    <UnsavedDraftBoundary>
      <CreditDraft dirty={canWrite && Boolean(name.trim() || detail.trim() || kind !== "book")} />
      <section aria-label="Credits" className="space-y-3">
        <h2 className="text-base font-medium">Credits</h2>
        {credits.isPending ? <LoadingState label="Loading credits…" /> : null}
        {credits.error ? <ErrorState error={credits.error} retry={() => void credits.refetch()} /> : null}
        <FormError error={add.error} />
        {credits.data?.credits.length === 0 ? <EmptyState title="No credits yet." /> : null}
        {credits.data && credits.data.credits.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {credits.data.credits.map((credit) => (
              <li key={credit.id}>
                {creditLabels[credit.kind]} {credit.name}
                {credit.detail ? <span className="text-sm text-muted-foreground"> {credit.detail}</span> : null}
              </li>
            ))}
          </ul>
        ) : null}
        {canWrite ? (
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              add.mutate();
            }}
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="credit-kind">Credit kind</Label>
              <NativeSelect
                id="credit-kind"
                value={kind}
                onChange={(event) => setKind(event.target.value as CreditKind)}
              >
                {CREDIT_KINDS.map((value) => (
                  <option key={value} value={value}>
                    {creditLabels[value]}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="credit-name">Credit name</Label>
              <Input id="credit-name" value={name} onChange={(event) => setName(event.target.value)} />
            </div>
            <Button type="submit" disabled={add.isPending || !name.trim()}>
              Add credit
            </Button>
          </form>
        ) : null}
      </section>
      <section aria-label="Characters and ensembles" className="space-y-6">
        <h2 className="text-base font-medium">Characters and ensembles</h2>
        <NamedSection
          projectId={projectId}
          canWrite={canWrite}
          title="Characters"
          empty="No characters yet."
          label="Character name"
          collection="characters"
          singular="character"
        />
        <NamedSection
          projectId={projectId}
          canWrite={canWrite}
          title="Ensembles"
          empty="No ensembles yet."
          label="Ensemble name"
          collection="ensembles"
          singular="ensemble"
        />
      </section>
      <NamedSection
        projectId={projectId}
        canWrite={canWrite}
        title="Locations"
        empty="No locations yet."
        label="Location name"
        collection="locations"
        singular="location"
      />
    </UnsavedDraftBoundary>
  );
}

function CreditDraft({ dirty }: { dirty: boolean }) {
  useUnsavedField("credits", dirty);
  return null;
}
