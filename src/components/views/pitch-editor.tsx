"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { readJson } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MATERIAL_KINDS, materialLabels, type MaterialKind } from "@/lib/pitch-kinds";
import type { RatingSummary } from "@/lib/pitch-rating";
import type { PitchStanding } from "@/lib/pitch-standing";
import { PitchStandingView } from "@/components/views/pitch-standing";

type PitchMaterial = {
  id: string;
  kind: MaterialKind;
  title: string;
  body: string;
  url: string;
  pathname: string;
  contentType: string;
  position: number;
};

type PitchDetail = {
  id: string;
  title: string;
  premise: string;
  outline: string;
  storyline: string;
  slug: string | null;
  status: "draft" | "published";
  publishedAt: string | null;
  updatedAt: string;
  materials: PitchMaterial[];
};

type PitchPayload = { pitch: PitchDetail; rating?: RatingSummary | null };

function withPitch(previous: PitchPayload | undefined, pitch: PitchDetail): PitchPayload {
  return {
    pitch,
    rating: pitch.status === "published" ? previous?.rating ?? null : null,
  };
}

async function send(url: string, method: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: body instanceof FormData ? undefined : { "content-type": "application/json" },
    body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body),
  });
  return readJson<{ pitch: PitchDetail }>(response);
}

export function PitchEditor({ pitchId }: { pitchId: string }) {
  const queryClient = useQueryClient();
  const pitch = useQuery({
    queryKey: ["pitch", pitchId],
    queryFn: async () => readJson<PitchPayload>(await fetch(`/api/bff/pitches/${pitchId}`)),
  });
  const [materialTitle, setMaterialTitle] = useState("");
  const [materialBody, setMaterialBody] = useState("");
  const [materialUrl, setMaterialUrl] = useState("");
  const [kind, setKind] = useState<MaterialKind>("theme");
  const [file, setFile] = useState<File | null>(null);

  const save = useMutation({
    mutationFn: async (current: PitchDetail) =>
      send(`/api/bff/pitches/${pitchId}`, "PATCH", {
        title: current.title,
        premise: current.premise,
        outline: current.outline,
        storyline: current.storyline,
        slug: current.status === "draft" ? current.slug ?? undefined : undefined,
      }),
    onSuccess: (result) =>
      queryClient.setQueryData<PitchPayload>(["pitch", pitchId], (previous) => withPitch(previous, result.pitch)),
  });

  const publish = useMutation({
    mutationFn: async (current: PitchDetail) => {
      await save.mutateAsync(current);
      return send(`/api/bff/pitches/${pitchId}/publish`, "POST");
    },
    onSuccess: (result) => {
      queryClient.setQueryData<PitchPayload>(["pitch", pitchId], (previous) => withPitch(previous, result.pitch));
      void queryClient.invalidateQueries({ queryKey: ["pitch", pitchId] });
      void queryClient.invalidateQueries({ queryKey: ["pitch-standing", pitchId] });
    },
  });

  const unpublish = useMutation({
    mutationFn: async () => send(`/api/bff/pitches/${pitchId}/unpublish`, "POST"),
    onSuccess: (result) => {
      queryClient.setQueryData<PitchPayload>(["pitch", pitchId], (previous) => withPitch(previous, result.pitch));
      void queryClient.invalidateQueries({ queryKey: ["pitch", pitchId] });
      void queryClient.invalidateQueries({ queryKey: ["pitch-standing", pitchId] });
    },
  });

  const addMaterial = useMutation({
    mutationFn: async () => {
      if (kind === "file" || kind === "artwork") {
        const form = new FormData();
        form.set("kind", kind);
        form.set("title", materialTitle);
        if (file) form.set("file", file);
        return send(`/api/bff/pitches/${pitchId}/materials`, "POST", form);
      }
      return send(`/api/bff/pitches/${pitchId}/materials`, "POST", {
        kind,
        title: materialTitle,
        body: materialBody,
        url: kind === "link" ? materialUrl : "",
      });
    },
    onSuccess: (result) => {
      queryClient.setQueryData<PitchPayload>(["pitch", pitchId], (previous) => withPitch(previous, result.pitch));
      setMaterialTitle("");
      setMaterialBody("");
      setMaterialUrl("");
      setFile(null);
    },
  });

  const removeMaterial = useMutation({
    mutationFn: async (materialId: string) => send(`/api/bff/pitches/${pitchId}/materials/${materialId}`, "DELETE"),
    onSuccess: (result) =>
      queryClient.setQueryData<PitchPayload>(["pitch", pitchId], (previous) => withPitch(previous, result.pitch)),
  });

  const standing = useQuery({
    queryKey: ["pitch-standing", pitchId],
    enabled: pitch.data?.pitch.status === "published",
    queryFn: async () => readJson<{ standing: PitchStanding }>(await fetch(`/api/bff/pitches/${pitchId}/eligibility`)),
  });
  const current = pitch.data?.pitch;
  const error = pitch.error ?? save.error ?? publish.error ?? unpublish.error ?? addMaterial.error ?? removeMaterial.error;

  function update(patch: Partial<PitchDetail>) {
    if (!current) return;
    queryClient.setQueryData<PitchPayload>(["pitch", pitchId], (existing) => ({
      pitch: { ...(existing?.pitch ?? current), ...patch },
      rating: existing?.rating ?? null,
    }));
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Edit pitch</h1>
        <p className="text-sm text-muted-foreground">
          <Link href="/app/pitches" className="underline underline-offset-4">
            Back to pitches
          </Link>
        </p>
      </div>
      {pitch.isPending ? <p className="text-sm text-muted-foreground">Loading pitch…</p> : null}
      {error ? <p role="alert">{error.message}</p> : null}
      {current ? (
        <>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              save.mutate(current);
            }}
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="edit-title">Title</Label>
              <Input id="edit-title" value={current.title} maxLength={140} onChange={(event) => update({ title: event.target.value })} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="premise">Premise</Label>
              <Textarea id="premise" value={current.premise} onChange={(event) => update({ premise: event.target.value })} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="outline">Outline</Label>
              <Textarea id="outline" value={current.outline} onChange={(event) => update({ outline: event.target.value })} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="storyline">Storyline</Label>
              <Textarea id="storyline" value={current.storyline} onChange={(event) => update({ storyline: event.target.value })} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="public-address">Public address</Label>
              <Input
                id="public-address"
                value={current.slug ?? ""}
                disabled={current.status === "published"}
                onChange={(event) => update({ slug: event.target.value })}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="outline" disabled={save.isPending}>
                Save
              </Button>
              {current.status === "published" ? (
                <Button type="button" variant="outline" onClick={() => unpublish.mutate()} disabled={unpublish.isPending}>
                  Unpublish
                </Button>
              ) : (
                <Button type="button" onClick={() => publish.mutate(current)} disabled={publish.isPending}>
                  Publish
                </Button>
              )}
              {current.status === "published" && current.slug ? (
                <Button variant="outline" asChild>
                  <Link href={`/pitches/${current.slug}`}>Public page</Link>
                </Button>
              ) : null}
            </div>
          </form>
          {current.status === "published" && standing.data ? <PitchStandingView standing={standing.data.standing} /> : null}
          {standing.error ? <p role="alert">{standing.error.message}</p> : null}
          <section className="flex flex-col gap-4" aria-labelledby="materials-heading">
            <h2 id="materials-heading" className="text-base font-medium">
              Materials
            </h2>
            <ul className="flex flex-col gap-2">
              {current.materials.map((material) => (
                <li key={material.id} className="flex items-start justify-between gap-3 rounded-lg border border-border px-3 py-2">
                  <div>
                    <p className="text-sm font-medium">
                      {materialLabels[material.kind]}
                      {material.title ? `: ${material.title}` : ""}
                    </p>
                    {material.body ? <p className="text-sm text-muted-foreground">{material.body}</p> : null}
                  </div>
                  <Button type="button" variant="ghost" onClick={() => removeMaterial.mutate(material.id)}>
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
            <form
              className="flex flex-col gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                addMaterial.mutate();
              }}
            >
              <div className="flex flex-col gap-2">
                <Label htmlFor="material-kind">Kind</Label>
                <select
                  id="material-kind"
                  className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
                  value={kind}
                  onChange={(event) => setKind(event.target.value as MaterialKind)}
                >
                  {MATERIAL_KINDS.map((item) => (
                    <option key={item} value={item}>
                      {materialLabels[item]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="material-title">Material title</Label>
                <Input id="material-title" value={materialTitle} onChange={(event) => setMaterialTitle(event.target.value)} />
              </div>
              {kind === "link" ? (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="material-url">Link</Label>
                  <Input id="material-url" value={materialUrl} onChange={(event) => setMaterialUrl(event.target.value)} />
                </div>
              ) : null}
              {kind === "file" || kind === "artwork" ? (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="material-file">File</Label>
                  <Input id="material-file" type="file" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="material-body">Text</Label>
                  <Textarea id="material-body" value={materialBody} onChange={(event) => setMaterialBody(event.target.value)} />
                </div>
              )}
              <Button type="submit" variant="outline" disabled={addMaterial.isPending}>
                Add material
              </Button>
            </form>
          </section>
        </>
      ) : null}
    </div>
  );
}
