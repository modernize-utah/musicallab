"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { NativeSelect } from "@/components/common/native-select";
import { ConfirmButton } from "@/components/common/confirm-button";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { ErrorState, LoadingState } from "@/components/common/states";
import { FormReveal } from "@/components/common/form-reveal";
import { UnsavedDraftProvider, useUnsavedField } from "@/components/common/unsaved-draft";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

type Program = {
  id: string;
  mode: "upload" | "live";
  publicToken: string;
  accent: string;
  font: "serif" | "sans" | "mono";
};

type Sponsor = { id?: string; name: string; level: string };

type Editor = {
  title: string;
  program: Program | null;
  sponsors: Sponsor[];
};

const HEX = /^#[0-9a-f]{6}$/i;
const PAPER = "#ffffff";
const FAMILIES = {
  serif: "Georgia, 'Times New Roman', serif",
  sans: "system-ui, sans-serif",
  mono: "ui-monospace, monospace",
} as const;

function FileForm({
  label,
  accept,
  button,
  pending,
  disabled,
  onFile,
}: {
  label: string;
  accept: string;
  button: string;
  pending: boolean;
  disabled: boolean;
  onFile: (file: File) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  useUnsavedField(`file-${label}`, Boolean(file));
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (file) onFile(file);
      }}
    >
      <FormField label={label}>
        {(field) => (
          <Input {...field} type="file" required accept={accept} disabled={disabled} onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        )}
      </FormField>
      <Button type="submit" variant="outline" className="w-fit" disabled={!file || pending || disabled}>
        {button}
      </Button>
    </form>
  );
}

export function ProgramDesk({ licenseId }: { licenseId: string }) {
  const client = useQueryClient();
  const queryKey = queryKeys.productions.program(licenseId);
  const board = useQuery({
    queryKey,
    queryFn: async () => (await apiFetch<{ program: Editor }>(`/api/bff/productions/${licenseId}/program`)).program,
  });
  const current = board.data?.program;
  const [mode, setMode] = useState<"upload" | "live" | "">("");
  const [accent, setAccent] = useState<string | null>(null);
  const [font, setFont] = useState("");
  const [sponsorOpen, setSponsorOpen] = useState(false);
  const [filesOpen, setFilesOpen] = useState(false);
  const chosenMode = mode || current?.mode || "live";
  const chosenFont = (font || current?.font || "serif") as keyof typeof FAMILIES;
  const chosenAccent = accent ?? current?.accent ?? "";
  const refresh = () => client.invalidateQueries({ queryKey });
  const saved = Boolean(current);

  const save = useMutation({
    mutationFn: () =>
      apiFetch(`/api/bff/productions/${licenseId}/program`, {
        method: "PUT",
        body: { mode: chosenMode, accent: chosenAccent, font: chosenFont },
      }),
    onSuccess: async () => {
      await refresh();
      toast.success("Program saved");
    },
  });
  const addSponsor = useMutation({
    mutationFn: () => apiFetch(`/api/bff/productions/${licenseId}/program/sponsors`, { body: { name: sponsorName, level } }),
    onSuccess: async () => {
      setSponsorName("");
      setLevel("");
      toast.success("Sponsor saved");
      await refresh();
    },
  });
  const upload = useMutation({
    mutationFn: (input: { kind: "cover" | "upload"; file: File }) => {
      const form = new FormData();
      form.set("kind", input.kind);
      form.set("file", input.file);
      return apiFetch(`/api/bff/productions/${licenseId}/program`, { body: form });
    },
    onSuccess: async () => {
      await refresh();
      toast.success("File saved");
    },
  });
  const rotate = useMutation({
    mutationFn: () => apiFetch(`/api/bff/productions/${licenseId}/program/token`, { method: "POST" }),
    onSuccess: async () => {
      await refresh();
      toast.success("Public link rotated");
    },
  });
  const [sponsorName, setSponsorName] = useState("");
  const [level, setLevel] = useState("");
  const savedMode = current?.mode || "live";
  const savedFont = current?.font || "serif";
  const savedAccent = current?.accent ?? "";
  const programDirty =
    Boolean(board.data) &&
    (chosenMode !== savedMode ||
      chosenFont !== savedFont ||
      chosenAccent !== savedAccent ||
      Boolean(sponsorName.trim() || level.trim()));

  if (board.isPending) return <LoadingState label="Loading program…" />;
  if (!board.data) return <ErrorState error={board.error} retry={() => void board.refetch()} />;
  const token = current?.publicToken;

  return (
    <PageContainer size="wide">
      <UnsavedDraftProvider>
      <ProgramDraft dirty={programDirty} />
      <PageHeader
        title="Program"
        description="The digital program audiences open from the QR code. Save first, then download the QR or upload files."
        actions={
          <>
            <Button variant="outline" asChild>
              <a href={`/api/bff/productions/${licenseId}/program-data?format=csv`}>Download data</a>
            </Button>
            {saved ? (
              <Button variant="outline" asChild>
                <a href={`/api/bff/productions/${licenseId}/program/qr`}>Download QR</a>
              </Button>
            ) : (
              <p className="text-sm text-muted-foreground">Save the program before downloading the QR code.</p>
            )}
            {token ? (
              <Button variant="outline" asChild>
                <a href={`/programs/${token}`}>Public program</a>
              </Button>
            ) : null}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <PageSection title="Look">
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              save.mutate();
            }}
          >
            <FormField label="Mode" description="Live builds the program from the script and cast. Upload shows your own file.">
              {(field) => (
                <NativeSelect {...field} value={chosenMode} onChange={(event) => setMode(event.target.value as "upload" | "live")}>
                  <option value="live">Live</option>
                  <option value="upload">Upload</option>
                </NativeSelect>
              )}
            </FormField>
            <FormField label="Accent" description="A hex color dark enough to read on white, such as #7c3aed.">
              {(field) => (
                <div className="flex items-center gap-2">
                  <Input
                    type="color"
                    aria-label="Accent picker"
                    className="h-8 w-12 shrink-0 cursor-pointer p-1"
                    value={HEX.test(chosenAccent) ? chosenAccent : "#000000"}
                    onChange={(event) => setAccent(event.target.value)}
                  />
                  <Input {...field} value={chosenAccent} onChange={(event) => setAccent(event.target.value)} />
                </div>
              )}
            </FormField>
            <FormField label="Font">
              {(field) => (
                <NativeSelect {...field} value={chosenFont} onChange={(event) => setFont(event.target.value)}>
                  <option value="serif">Serif</option>
                  <option value="sans">Sans</option>
                  <option value="mono">Mono</option>
                </NativeSelect>
              )}
            </FormField>
            <div
              className="rounded-lg border border-border p-4"
              style={{ backgroundColor: PAPER, color: HEX.test(chosenAccent) ? chosenAccent : "#171717", fontFamily: FAMILIES[chosenFont] }}
            >
              <p className="text-lg font-semibold">{board.data.title}</p>
              <p className="text-sm">Preview on the program’s white page.</p>
            </div>
            <FormError error={save.error} />
            <FormStatus message={save.isSuccess ? "Program saved." : null} />
            <Button type="submit" className="w-fit" disabled={save.isPending}>
              Save program
            </Button>
            {saved ? (
              <ConfirmButton
                title="Rotate the public link?"
                description="The old program link and QR code will stop working."
                confirmLabel="Rotate link"
                onConfirm={() => rotate.mutate()}
              >
                Rotate public link
              </ConfirmButton>
            ) : null}
            <FormError error={rotate.error} />
          </form>
        </PageSection>
        <PageSection title="Sponsors" description="Sponsors can be added here. This screen cannot edit or delete a saved sponsor.">
          {board.data.sponsors.length ? (
            <ul className="flex flex-col gap-1 text-sm">
              {board.data.sponsors.map((sponsor) => (
                <li key={sponsor.id ?? `${sponsor.name}-${sponsor.level}`}>
                  {sponsor.name}
                  {sponsor.level ? <span className="text-muted-foreground"> · {sponsor.level}</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No sponsors yet.</p>
          )}
          <FormReveal label="Add a sponsor" open={sponsorOpen} onOpen={() => setSponsorOpen(true)}>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              addSponsor.mutate();
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Sponsor name">
                {(field) => <Input {...field} required value={sponsorName} onChange={(event) => setSponsorName(event.target.value)} />}
              </FormField>
              <FormField label="Level" description="Optional, such as Gold.">
                {(field) => <Input {...field} value={level} onChange={(event) => setLevel(event.target.value)} />}
              </FormField>
            </div>
            <FormError error={addSponsor.error} />
            <FormStatus message={addSponsor.isSuccess ? "Sponsor saved." : null} />
            <Button type="submit" variant="outline" className="w-fit" disabled={addSponsor.isPending}>
              Add sponsor
            </Button>
          </form>
          </FormReveal>
        </PageSection>
        <PageSection title="Files">
          {saved ? null : <p className="text-sm text-muted-foreground">Save the program before uploading a cover or program file.</p>}
          <FormReveal label="Upload files" open={filesOpen} onOpen={() => setFilesOpen(true)}>
          <FileForm
            label="Cover"
            accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
            button="Upload cover"
            pending={upload.isPending}
            disabled={!saved}
            onFile={(file) => upload.mutate({ kind: "cover", file })}
          />
          <FileForm
            label="Program file"
            accept="application/pdf,image/png,image/jpeg,image/webp,image/gif"
            button="Upload program"
            pending={upload.isPending}
            disabled={!saved}
            onFile={(file) => upload.mutate({ kind: "upload", file })}
          />
          <FormError error={upload.error} />
          </FormReveal>
        </PageSection>
      </div>
      </UnsavedDraftProvider>
    </PageContainer>
  );
}

function ProgramDraft({ dirty }: { dirty: boolean }) {
  useUnsavedField("program", dirty);
  return null;
}
