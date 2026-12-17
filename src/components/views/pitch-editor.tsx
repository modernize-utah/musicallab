"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/common/confirm-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MATERIAL_KINDS, materialLabels, type MaterialKind } from "@/lib/pitch-kinds";
import { PitchStandingView } from "@/components/views/pitch-standing";
import { PageContainer, PageHeader } from "@/components/common/page";
import { NativeSelect } from "@/components/common/native-select";
import { usePitch, usePitchStanding, useStorePitch, type PitchDetail, type PitchResult } from "@/hooks/use-pitch";

type Draft = Pick<PitchDetail, "title" | "premise" | "outline" | "storyline" | "slug">;

export function PitchEditor({ pitchId }: { pitchId: string }) {
  const pitch = usePitch(pitchId);
  const storePitch = useStorePitch(pitchId);
  const [materialTitle, setMaterialTitle] = useState("");
  const [materialBody, setMaterialBody] = useState("");
  const [materialUrl, setMaterialUrl] = useState("");
  const [kind, setKind] = useState<MaterialKind>("theme");
  const [file, setFile] = useState<File | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);

  const save = useMutation({
    mutationFn: async (current: PitchDetail) =>
      apiFetch<PitchResult>(`/api/bff/pitches/${pitchId}`, {
        method: "PATCH",
        body: {
          title: current.title,
          premise: current.premise,
          outline: current.outline,
          storyline: current.storyline,
          slug: current.status === "draft" ? current.slug ?? undefined : undefined,
        },
      }),
    onSuccess: (result) => {
      storePitch(result.pitch);
      setDraft(null);
    },
  });

  const publish = useMutation({
    mutationFn: async (current: PitchDetail) => {
      await save.mutateAsync(current);
      return apiFetch<PitchResult>(`/api/bff/pitches/${pitchId}/publish`, { method: "POST" });
    },
    onSuccess: (result) => {
      storePitch(result.pitch, { refetchStanding: true });
    },
  });

  const unpublish = useMutation({
    mutationFn: async () => apiFetch<PitchResult>(`/api/bff/pitches/${pitchId}/unpublish`, { method: "POST" }),
    onSuccess: (result) => {
      storePitch(result.pitch, { refetchStanding: true });
    },
  });

  const addMaterial = useMutation({
    mutationFn: async () => {
      if (kind === "file" || kind === "artwork") {
        const form = new FormData();
        form.set("kind", kind);
        form.set("title", materialTitle);
        if (file) form.set("file", file);
        return apiFetch<PitchResult>(`/api/bff/pitches/${pitchId}/materials`, { method: "POST", body: form });
      }
      return apiFetch<PitchResult>(`/api/bff/pitches/${pitchId}/materials`, {
        body: {
          kind,
          title: materialTitle,
          body: materialBody,
          url: kind === "link" ? materialUrl : "",
        },
      });
    },
    onSuccess: (result) => {
      storePitch(result.pitch);
      setMaterialTitle("");
      setMaterialBody("");
      setMaterialUrl("");
      setFile(null);
    },
  });

  const removeMaterial = useMutation({
    mutationFn: async (materialId: string) => apiFetch<PitchResult>(`/api/bff/pitches/${pitchId}/materials/${materialId}`, { method: "DELETE" }),
    onSuccess: (result) =>
      storePitch(result.pitch),
  });

  const standing = usePitchStanding(pitchId, pitch.data?.pitch.status === "published");
  const current = pitch.data?.pitch;
  const error = pitch.error ?? save.error ?? publish.error ?? unpublish.error ?? addMaterial.error ?? removeMaterial.error;

  const fields: Draft | null = draft ?? (current ? { title: current.title, premise: current.premise, outline: current.outline, storyline: current.storyline, slug: current.slug } : null);
  const edited = current && fields ? { ...current, ...fields } : null;

  function update(patch: Partial<Draft>) {
    if (fields) setDraft({ ...fields, ...patch });
  }

  return (
    <PageContainer>
      <div className="space-y-1">
        <PageHeader title="Edit pitch" />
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
              save.mutate(edited ?? current);
            }}
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="edit-title">Title</Label>
              <Input id="edit-title" value={fields?.title ?? ""} maxLength={140} onChange={(event) => update({ title: event.target.value })} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="premise">Premise</Label>
              <Textarea id="premise" value={fields?.premise ?? ""} onChange={(event) => update({ premise: event.target.value })} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="outline">Outline</Label>
              <Textarea id="outline" value={fields?.outline ?? ""} onChange={(event) => update({ outline: event.target.value })} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="storyline">Storyline</Label>
              <Textarea id="storyline" value={fields?.storyline ?? ""} onChange={(event) => update({ storyline: event.target.value })} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="public-address">Public address</Label>
              <Input
                id="public-address"
                value={fields?.slug ?? ""}
                disabled={current.status === "published"}
                onChange={(event) => update({ slug: event.target.value })}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" variant="outline" disabled={save.isPending}>
                Save
              </Button>
              {current.status === "published" ? (
                <ConfirmButton
                  variant="outline"
                  title="Unpublish this pitch?"
                  description="The public page goes offline and the pitch stops collecting interest and ratings."
                  confirmLabel="Unpublish"
                  disabled={unpublish.isPending}
                  onConfirm={() => unpublish.mutate()}
                >
                  Unpublish
                </ConfirmButton>
              ) : (
                <Button type="button" onClick={() => publish.mutate(edited ?? current)} disabled={publish.isPending}>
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
          {current.status === "published" && standing.data ? <PitchStandingView standing={standing.data} /> : null}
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
                  <ConfirmButton
                    variant="ghost"
                    destructive
                    title="Remove this material?"
                    description="The material is deleted from the pitch."
                    confirmLabel="Remove"
                    disabled={removeMaterial.isPending}
                    onConfirm={() => removeMaterial.mutate(material.id)}
                  >
                    Remove
                  </ConfirmButton>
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
                <NativeSelect
                  id="material-kind"
                  value={kind}
                  onChange={(event) => setKind(event.target.value as MaterialKind)}
                >
                  {MATERIAL_KINDS.map((item) => (
                    <option key={item} value={item}>
                      {materialLabels[item]}
                    </option>
                  ))}
                </NativeSelect>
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
    </PageContainer>
  );
}
