"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/common/confirm-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { httpUrl } from "@/lib/http-url";
import { MATERIAL_KINDS, materialLabels, type MaterialKind } from "@/lib/pitch-kinds";
import { materialAccessName } from "@/lib/pitch-materials";
import { pitchDraftDirty } from "@/lib/pitch-draft";
import { PitchStandingView } from "@/components/views/pitch-standing";
import { PageActions, PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { NativeSelect } from "@/components/common/native-select";
import { ErrorState, LoadingState } from "@/components/common/states";
import { UnsavedNavLink } from "@/components/common/unsaved-nav-link";
import { ChevronLeftIcon } from "lucide-react";
import { usePitch, usePitchStanding, useStorePitch, type PitchDetail, type PitchResult } from "@/hooks/use-pitch";

type Draft = Pick<PitchDetail, "title" | "premise" | "outline" | "storyline" | "slug">;

type MaterialDraft = {
  kind: MaterialKind;
  title: string;
  body: string;
  url: string;
  file: File | null;
};

function draftMatchesSubmitted(draft: Draft, submitted: PitchDetail) {
  return (
    draft.title === submitted.title &&
    draft.premise === submitted.premise &&
    draft.outline === submitted.outline &&
    draft.storyline === submitted.storyline &&
    (draft.slug ?? "") === (submitted.slug ?? "")
  );
}

function sameMaterialDraft(left: MaterialDraft, right: MaterialDraft) {
  return left.kind === right.kind && left.title === right.title && left.body === right.body && left.url === right.url && left.file === right.file;
}

export function PitchEditor({ pitchId }: { pitchId: string }) {
  const pitch = usePitch(pitchId);
  const storePitch = useStorePitch(pitchId);
  const [materialTitle, setMaterialTitle] = useState("");
  const [materialBody, setMaterialBody] = useState("");
  const [materialUrl, setMaterialUrl] = useState("");
  const [kind, setKind] = useState<MaterialKind>("theme");
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [addingMaterial, setAddingMaterial] = useState(false);
  const materialDraftRef = useRef<MaterialDraft>({ kind: "theme", title: "", body: "", url: "", file: null });
  useEffect(() => {
    materialDraftRef.current = { kind, title: materialTitle, body: materialBody, url: materialUrl, file };
  }, [kind, materialTitle, materialBody, materialUrl, file]);

  function resetFileInput() {
    setFile(null);
    setFileKey((current) => current + 1);
  }

  function resetMaterialForm() {
    setKind("theme");
    setMaterialTitle("");
    setMaterialBody("");
    setMaterialUrl("");
    resetFileInput();
  }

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
    onSuccess: (result, submitted) => {
      storePitch(result.pitch);
      setDraft((latest) => (latest && !draftMatchesSubmitted(latest, submitted) ? latest : null));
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
    mutationFn: async (submitted: MaterialDraft) => {
      if (submitted.kind === "file" || submitted.kind === "artwork") {
        const form = new FormData();
        form.set("kind", submitted.kind);
        form.set("title", submitted.title);
        if (submitted.file) form.set("file", submitted.file);
        const result = await apiFetch<PitchResult>(`/api/bff/pitches/${pitchId}/materials`, { method: "POST", body: form });
        return { result, submitted };
      }
      const result = await apiFetch<PitchResult>(`/api/bff/pitches/${pitchId}/materials`, {
        body: {
          kind: submitted.kind,
          title: submitted.title,
          body: submitted.body,
          url: submitted.kind === "link" ? submitted.url : "",
        },
      });
      return { result, submitted };
    },
    onSuccess: ({ result, submitted }) => {
      storePitch(result.pitch);
      if (sameMaterialDraft(materialDraftRef.current, submitted)) {
        resetMaterialForm();
        setAddingMaterial(false);
        return;
      }
      resetFileInput();
    },
    onError: () => {
      resetFileInput();
    },
  });

  const removeMaterial = useMutation({
    mutationFn: async (materialId: string) => apiFetch<PitchResult>(`/api/bff/pitches/${pitchId}/materials/${materialId}`, { method: "DELETE" }),
    onSuccess: (result) => storePitch(result.pitch),
  });

  const standing = usePitchStanding(pitchId, pitch.data?.pitch.status === "published");
  const current = pitch.data?.pitch;
  const error = pitch.error ?? save.error ?? publish.error ?? unpublish.error ?? addMaterial.error ?? removeMaterial.error;

  const fields: Draft | null =
    draft ??
    (current
      ? { title: current.title, premise: current.premise, outline: current.outline, storyline: current.storyline, slug: current.slug }
      : null);
  const edited = current && fields ? { ...current, ...fields } : null;
  const dirty = current
    ? pitchDraftDirty(
        { title: current.title, premise: current.premise, outline: current.outline, storyline: current.storyline, slug: current.slug },
        draft,
      )
    : false;

  function update(patch: Partial<Draft>) {
    if (fields) setDraft({ ...fields, ...patch });
  }

  const actions =
    current && edited ? (
      <PageActions
        primary={
          current.status === "published" ? (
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
            <Button type="button" onClick={() => publish.mutate(edited)} disabled={publish.isPending}>
              Publish
            </Button>
          )
        }
        secondary={
          <>
            <Button type="button" variant="outline" disabled={save.isPending} onClick={() => save.mutate(edited)}>
              Save
            </Button>
            {current.status === "published" && current.slug ? (
              <Button variant="outline" asChild>
                <Link href={`/pitches/${current.slug}`}>Public page</Link>
              </Button>
            ) : null}
          </>
        }
      />
    ) : null;

  return (
    <PageContainer>
      <PageHeader
        title="Edit pitch"
        actions={actions}
        backLink={
          <UnsavedNavLink
            href="/app/pitches"
            dirty={dirty}
            className="inline-flex min-h-11 w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground md:min-h-0"
          >
            <ChevronLeftIcon className="size-4" aria-hidden="true" />
            Back to pitches
          </UnsavedNavLink>
        }
      />
      {dirty ? <p className="text-sm text-amber-700 dark:text-amber-300">You have unsaved changes.</p> : null}

      {pitch.isPending ? <LoadingState label="Loading pitch…" /> : null}
      {error ? <ErrorState error={error} /> : null}

      {current && fields ? (
        <>
          <form
            className="flex flex-col gap-6"
            onSubmit={(event) => {
              event.preventDefault();
              save.mutate(edited ?? current);
            }}
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="edit-title">Title</Label>
              <Input id="edit-title" value={fields.title} maxLength={140} onChange={(event) => update({ title: event.target.value })} />
            </div>

            <PageSection title="Story" description="Premise, outline, and storyline stay private until you publish.">
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="premise">Premise</Label>
                  <Textarea id="premise" value={fields.premise} onChange={(event) => update({ premise: event.target.value })} />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="outline">Outline</Label>
                  <Textarea id="outline" value={fields.outline} onChange={(event) => update({ outline: event.target.value })} />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="storyline">Storyline</Label>
                  <Textarea id="storyline" value={fields.storyline} onChange={(event) => update({ storyline: event.target.value })} />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="public-address">Public address</Label>
                  <Input
                    id="public-address"
                    value={fields.slug ?? ""}
                    disabled={current.status === "published"}
                    onChange={(event) => update({ slug: event.target.value })}
                  />
                </div>
              </div>
            </PageSection>
          </form>

          {current.status === "published" && standing.data ? <PitchStandingView standing={standing.data} /> : null}
          {standing.error ? <ErrorState error={standing.error} /> : null}

          <PageSection title="Materials" description="Themes, links, and files that support the pitch.">
            {current.materials.length === 0 && !addingMaterial ? (
              <p className="text-sm text-muted-foreground">No materials yet.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {current.materials.map((material) => {
                  const name = materialAccessName(material, current.materials);
                  const link = material.kind === "link" ? httpUrl(material.url) : null;
                  const file = material.kind === "file" || material.kind === "artwork";
                  return (
                    <li key={material.id} className="flex items-start justify-between gap-3 rounded-lg border border-border px-3 py-2">
                      <div className="flex min-w-0 flex-col gap-1">
                        <p className="text-sm font-medium">
                          {materialLabels[material.kind]}
                          {material.title ? `: ${material.title}` : ""}
                        </p>
                        {material.body ? <p className="text-sm text-muted-foreground">{material.body}</p> : null}
                        {file && material.pathname ? (
                          <a className="text-sm underline underline-offset-4" href={`/api/bff/pitches/${pitchId}/materials/${material.id}`}>
                            Download {name}
                          </a>
                        ) : null}
                        {file && !material.pathname ? <p className="text-sm text-muted-foreground">This file is unavailable.</p> : null}
                        {link ? (
                          <a className="text-sm underline underline-offset-4" href={link}>
                            Open {name}
                          </a>
                        ) : null}
                        {material.kind === "link" && !link ? <p className="text-sm text-muted-foreground">This link is unavailable.</p> : null}
                      </div>
                      <ConfirmButton
                        variant="ghost"
                        destructive
                        title={`Remove ${name}?`}
                        description={`${name} is deleted from the pitch.`}
                        confirmLabel={`Remove ${name}`}
                        disabled={removeMaterial.isPending}
                        onConfirm={() => removeMaterial.mutate(material.id)}
                      >
                        Remove {name}
                      </ConfirmButton>
                    </li>
                  );
                })}
              </ul>
            )}

            {addingMaterial ? (
              <form
                className="flex flex-col gap-3 rounded-lg border border-dashed border-border p-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  addMaterial.mutate({ kind, title: materialTitle, body: materialBody, url: materialUrl, file });
                }}
              >
                <div className="flex flex-col gap-2">
                  <Label htmlFor="material-kind">Kind</Label>
                  <NativeSelect id="material-kind" value={kind} onChange={(event) => setKind(event.target.value as MaterialKind)}>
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
                    <Input
                      key={fileKey}
                      id="material-file"
                      type="file"
                      onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                    />
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="material-body">Text</Label>
                    <Textarea id="material-body" value={materialBody} onChange={(event) => setMaterialBody(event.target.value)} />
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={addMaterial.isPending}>
                    Add material
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setAddingMaterial(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="w-fit"
                onClick={() => {
                  resetMaterialForm();
                  setAddingMaterial(true);
                }}
              >
                Add material
              </Button>
            )}
          </PageSection>
        </>
      ) : null}
    </PageContainer>
  );
}
