"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { readJson } from "@/lib/api";
import { CREDIT_KINDS, creditLabels, type CreditKind } from "@/lib/script";
import { NoteThread } from "@/components/views/note-thread";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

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
    queryKey: [collection, projectId],
    queryFn: async () => readJson<Record<string, Named[]>>(await fetch(`/api/bff/lab-projects/${projectId}/${collection}`)),
  });
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const items = rows.data?.[collection] ?? [];
  const save = useMutation({
    mutationFn: async () => {
      const path = editing
        ? `/api/bff/lab-projects/${projectId}/${collection}/${editing}`
        : `/api/bff/lab-projects/${projectId}/${collection}`;
      return readJson(
        await fetch(path, {
          method: editing ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name, description }),
        }),
      );
    },
    onSuccess: () => {
      setName("");
      setDescription("");
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: [collection, projectId] });
    },
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/bff/lab-projects/${projectId}/${collection}/${id}`, { method: "DELETE" });
      if (!response.ok && response.status !== 204) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Request failed");
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [collection, projectId] });
    },
  });
  const error = rows.error ?? save.error ?? remove.error;

  return (
    <section aria-label={title} className="space-y-3">
      <h2 className="text-base font-medium">{title}</h2>
      {rows.isPending ? <p className="text-sm text-muted-foreground">Loading…</p> : null}
      {error ? <p role="alert">{error.message}</p> : null}
      {rows.data && items.length === 0 ? <p className="text-sm">{empty}</p> : null}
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
                  <Button type="button" variant="outline" size="sm" onClick={() => remove.mutate(item.id)}>
                    Delete {item.name}
                  </Button>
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
          <Button type="submit" disabled={save.isPending || !name.trim()}>
            {editing ? `Save ${singular}` : `Add ${singular}`}
          </Button>
        </form>
      ) : null}
    </section>
  );
}

export function ScriptSections({ projectId, canWrite }: { projectId: string; canWrite: boolean }) {
  const queryClient = useQueryClient();
  const credits = useQuery({
    queryKey: ["credits", projectId],
    queryFn: async () => readJson<{ credits: Credit[] }>(await fetch(`/api/bff/lab-projects/${projectId}/credits`)),
  });
  const [kind, setKind] = useState<CreditKind>("book");
  const [name, setName] = useState("");
  const [detail, setDetail] = useState("");
  const add = useMutation({
    mutationFn: async () =>
      readJson(
        await fetch(`/api/bff/lab-projects/${projectId}/credits`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ kind, name, detail }),
        }),
      ),
    onSuccess: () => {
      setName("");
      setDetail("");
      void queryClient.invalidateQueries({ queryKey: ["credits", projectId] });
    },
  });

  return (
    <>
      <section aria-label="Credits" className="space-y-3">
        <h2 className="text-base font-medium">Credits</h2>
        {credits.error || add.error ? <p role="alert">{(credits.error ?? add.error)?.message}</p> : null}
        {credits.data?.credits.length === 0 ? <p className="text-sm">No credits yet.</p> : null}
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
              <select
                id="credit-kind"
                className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
                value={kind}
                onChange={(event) => setKind(event.target.value as CreditKind)}
              >
                {CREDIT_KINDS.map((value) => (
                  <option key={value} value={value}>
                    {creditLabels[value]}
                  </option>
                ))}
              </select>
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
    </>
  );
}
