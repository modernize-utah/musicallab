"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { catalogLabel, workflowLabel } from "@/lib/lab-project";
import { VersionActions } from "@/components/views/version-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { NativeSelect } from "@/components/common/native-select";
import { ConfirmButton } from "@/components/common/confirm-button";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { LoadingState, QueryState } from "@/components/common/states";
import { StatusBadge, toneFor } from "@/components/common/status-badge";
import { UnsavedDraftProvider, useUnsavedField } from "@/components/common/unsaved-draft";

type Marked = { id: string; title: string; targetType: "scene" | "song"; targetId: string; mark: string; note: string };
type MarkInput = { targetType: "scene" | "song"; targetId: string; mark: string; note: string };

type Board = {
  workflowPhase: string;
  catalogStatus: string;
  instructions: string;
  ownerConfirmed: boolean;
  pmConfirmed: boolean;
  scenes: Marked[];
  songs: Marked[];
};

const MARKS = [
  ["keep", "Keep"],
  ["cut", "Cut"],
  ["rewrite", "Rewrite"],
  ["replace", "Replace"],
  ["shorten", "Shorten"],
  ["lengthen", "Lengthen"],
] as const;

export function PolishDesk({ projectId }: { projectId: string }) {
  const client = useQueryClient();
  const board = useQuery({
    queryKey: queryKeys.labProjects.polish(projectId),
    queryFn: async () => (await apiFetch<{ polish: Board }>(`/api/bff/lab-projects/${projectId}/polish`)).polish,
  });
  const [message, setMessage] = useState("");
  const versions = useQuery({
    queryKey: queryKeys.labProjects.versions(projectId),
    queryFn: async () =>
      apiFetch<{ canSnapshot: boolean; versions: Array<{ number: number; label: string }> }>(
        `/api/bff/lab-projects/${projectId}/versions`,
      ),
  });
  const nextVersion = (versions.data?.versions ?? []).reduce((max, row) => Math.max(max, row.number), 0) + 1;

  async function refresh(text: string) {
    await Promise.all([
      client.invalidateQueries({ queryKey: queryKeys.labProjects.polish(projectId) }),
      client.invalidateQueries({ queryKey: queryKeys.labProjects.versions(projectId) }),
      client.invalidateQueries({ queryKey: queryKeys.labProjects.detail(projectId) }),
    ]);
    setMessage(text);
  }
  function act(mutate: () => void) {
    setMessage("");
    mutate();
  }

  const saveInstructions = useMutation({
    mutationFn: (instructions: string) =>
      apiFetch(`/api/bff/lab-projects/${projectId}/feedback-requirements`, { method: "PUT", body: { instructions } }),
    onSuccess: () => refresh("Instructions saved."),
  });
  const enter = useMutation({
    mutationFn: () => apiFetch(`/api/bff/lab-projects/${projectId}/enter-polish`, { method: "POST" }),
    onSuccess: () => refresh("The project is in polish."),
  });
  const saveMark = useMutation({
    mutationFn: (input: MarkInput) => apiFetch(`/api/bff/lab-projects/${projectId}/marks`, { method: "PUT", body: input }),
    onSuccess: () => refresh("Mark saved."),
  });
  const confirm = useMutation({
    mutationFn: () => apiFetch(`/api/bff/lab-projects/${projectId}/marks/confirm`, { method: "POST" }),
    onSuccess: () => refresh("Marks confirmed."),
  });
  const release = useMutation({
    mutationFn: () => apiFetch(`/api/bff/lab-projects/${projectId}/release`, { method: "POST" }),
    onSuccess: () => refresh("Final version published."),
  });
  const error = saveInstructions.error ?? enter.error ?? saveMark.error ?? confirm.error ?? release.error;

  return (
    <PageContainer>
      <UnsavedDraftProvider>
      <PageHeader title="Polish" description="Collect beta feedback, mark what changes, and release the final version." />
      <FormStatus message={message || null} />
      <FormError error={error} />
      <QueryState query={board} loading={<LoadingState label="Loading polish…" />}>
        {(current) => {
          const marking = current.workflowPhase === "polish";
          const released = current.workflowPhase === "released";
          const both = current.ownerConfirmed && current.pmConfirmed;
          const confirmed = current.ownerConfirmed || current.pmConfirmed;
          const releaseBusy = release.isPending || saveMark.isPending || confirm.isPending || board.isFetching || versions.isPending;
          return (
            <>
              <div className="flex flex-wrap gap-2">
                <StatusBadge>{workflowLabel(current.workflowPhase)}</StatusBadge>
                <StatusBadge tone={toneFor(current.catalogStatus)}>{catalogLabel(current.catalogStatus)}</StatusBadge>
              </div>
              <InstructionsForm
                initial={current.instructions}
                pending={saveInstructions.isPending}
                onSave={(value) => act(() => saveInstructions.mutate(value))}
              />
              {current.workflowPhase === "beta_production" ? (
                <Button type="button" className="w-fit" disabled={enter.isPending} onClick={() => act(() => enter.mutate())}>
                  Enter polish
                </Button>
              ) : null}
              {marking ? (
                <>
                  <MarkList
                    title="Scenes"
                    projectId={projectId}
                    rows={current.scenes}
                    kind="scene"
                    pending={saveMark.isPending}
                    confirmed={confirmed}
                    onSave={(row) => act(() => saveMark.mutate(row))}
                  />
                  <MarkList
                    title="Songs"
                    projectId={projectId}
                    rows={current.songs}
                    kind="song"
                    pending={saveMark.isPending}
                    confirmed={confirmed}
                    onSave={(row) => act(() => saveMark.mutate(row))}
                  />
                  <PageSection title="Confirmation" description="Both the owner and the project manager confirm the marks before release.">
                    <ul className="flex flex-col gap-1 text-sm">
                      <li>{current.ownerConfirmed ? "Owner confirmed." : "Owner has not confirmed."}</li>
                      <li>{current.pmConfirmed ? "Project manager confirmed." : "Project manager has not confirmed."}</li>
                    </ul>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" variant="outline" disabled={confirm.isPending} onClick={() => act(() => confirm.mutate())}>
                        Confirm marks
                      </Button>
                      <ConfirmButton
                        title={`Release Version ${nextVersion}?`}
                        description={`This publishes Version ${nextVersion}, labeled final. The catalog status becomes Final, and polish marks can no longer change.`}
                        confirmLabel="Release"
                        disabled={!both || releaseBusy}
                        onConfirm={() => act(() => release.mutate())}
                      >
                        Release
                      </ConfirmButton>
                    </div>
                  </PageSection>
                </>
              ) : (
                <p>
                  {released
                    ? "This project is released. The final version is read-only."
                    : `Marks are available during polish. This project is in ${workflowLabel(current.workflowPhase)}.`}
                </p>
              )}
              {released ? (
                <ReadOnlyMarks title="Scenes" rows={current.scenes} />
              ) : null}
              {released ? <ReadOnlyMarks title="Songs" rows={current.songs} /> : null}
            </>
          );
        }}
      </QueryState>
      <VersionActions projectId={projectId} />
      </UnsavedDraftProvider>
    </PageContainer>
  );
}

function InstructionsForm({ initial, pending, onSave }: { initial: string; pending: boolean; onSave: (value: string) => void }) {
  const [instructions, setInstructions] = useState(initial);
  useUnsavedField("instructions", instructions !== initial);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(instructions);
      }}
    >
      <FormField label="Instructions" description="Beta productions see these on their feedback form.">
        {(field) => <Textarea {...field} rows={4} value={instructions} onChange={(event) => setInstructions(event.target.value)} />}
      </FormField>
      <Button type="submit" variant="outline" className="w-fit" disabled={pending}>
        Save instructions
      </Button>
    </form>
  );
}

function MarkList({
  title,
  projectId,
  rows,
  kind,
  pending,
  confirmed,
  onSave,
}: {
  title: string;
  projectId: string;
  rows: Marked[];
  kind: "scene" | "song";
  pending: boolean;
  confirmed: boolean;
  onSave: (row: MarkInput) => void;
}) {
  return (
    <PageSection title={title}>
      <ul className="flex flex-col gap-4">
        {rows.map((row) => (
          <MarkRow key={row.id} projectId={projectId} row={row} kind={kind} pending={pending} confirmed={confirmed} onSave={onSave} />
        ))}
      </ul>
    </PageSection>
  );
}

function ReadOnlyMarks({ title, rows }: { title: string; rows: Marked[] }) {
  if (rows.length === 0) return null;
  return (
    <PageSection title={title}>
      <ul className="flex flex-col gap-2 text-sm">
        {rows.map((row) => (
          <li key={row.id}>
            {row.title}: {row.mark}
            {row.note ? ` — ${row.note}` : ""}
          </li>
        ))}
      </ul>
    </PageSection>
  );
}

function MarkRow({
  projectId,
  row,
  kind,
  pending,
  confirmed,
  onSave,
}: {
  projectId: string;
  row: Marked;
  kind: "scene" | "song";
  pending: boolean;
  confirmed: boolean;
  onSave: (row: MarkInput) => void;
}) {
  const [mark, setMark] = useState(row.mark);
  const [note, setNote] = useState(row.note);
  useUnsavedField(`mark-${row.id}`, mark !== row.mark || note !== row.note);
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-border p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-medium">{row.title}</p>
        <Link className="text-sm underline underline-offset-4" href={`/app/lab-projects/${projectId}/script#${kind}-${row.id}`}>
          Edit {kind}
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
        <FormField label="Mark">
          {(field) => (
            <NativeSelect {...field} value={mark} onChange={(event) => setMark(event.target.value)}>
              {MARKS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </NativeSelect>
          )}
        </FormField>
        <FormField label="Note">
          {(field) => <Input {...field} value={note} onChange={(event) => setNote(event.target.value)} />}
        </FormField>
      </div>
      {confirmed ? (
        <ConfirmButton
          variant="outline"
          size="sm"
          className="w-fit"
          title={`Save the mark for ${row.title}?`}
          description="Saving this mark clears both confirmations. Release stays unavailable until the owner and the project manager confirm again."
          confirmLabel="Save mark"
          disabled={pending}
          onConfirm={() => onSave({ targetType: kind, targetId: row.id, mark, note })}
        >
          Save mark
        </ConfirmButton>
      ) : (
        <Button type="button" variant="outline" size="sm" className="w-fit" disabled={pending} onClick={() => onSave({ targetType: kind, targetId: row.id, mark, note })}>
          Save mark
        </Button>
      )}
    </li>
  );
}
