"use client";

import { useId, useState } from "react";
import { useUnsavedField } from "@/components/common/unsaved-draft";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/common/checkbox";
import { FormError, FormField } from "@/components/common/form-field";
import { NativeSelect } from "@/components/common/native-select";

export type AuthorshipOption = { value: string; label: string };

/**
 * One upload slot in a lab package: shows what is saved, and lets an uploader send a file with a
 * label. Each slot is its own form so its status and errors stay next to it.
 */
export function SlotUpload({
  endpoint,
  slot,
  songId,
  title,
  fileLabel,
  status,
  canUpload,
  accept,
  authorship,
  confirmHuman = false,
  tags = false,
  uploadLabel = `Upload ${title.toLowerCase()}`,
  onSaved,
}: {
  endpoint: string;
  slot: string;
  songId: string | null;
  title: string;
  /** Label of the file input. */
  fileLabel: string;
  /** What is saved in the slot now, such as "Saved Book" or "Missing". */
  status?: React.ReactNode;
  canUpload: boolean;
  accept?: string;
  /** When there is more than one option, the uploader picks one. */
  authorship?: { options: AuthorshipOption[]; initial?: string };
  /** Require the uploader to confirm a person made the file. */
  confirmHuman?: boolean;
  tags?: boolean;
  uploadLabel?: string;
  onSaved: () => unknown;
}) {
  const options = authorship?.options ?? [{ value: "human", label: "Human" }];
  const [label, setLabel] = useState(title);
  const [tagText, setTagText] = useState("");
  const [chosenAuthorship, setChosenAuthorship] = useState(authorship?.initial ?? options[0]!.value);
  const [confirmed, setConfirmed] = useState(false);
  const [chosen, setChosen] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [open, setOpen] = useState(false);
  const saved = typeof status === "string" && status.startsWith("Saved");
  useUnsavedField(useId(), canUpload && Boolean(chosen || confirmed || tagText.trim()));
  const upload = useMutation({
    mutationFn: () => {
      if (!chosen) throw new Error("Choose a file");
      const body = new FormData();
      body.set("file", chosen);
      body.set("slot", slot);
      body.set("label", label);
      body.set("authorship", chosenAuthorship);
      if (confirmHuman) body.set("humanConfirmed", confirmed ? "true" : "false");
      if (songId) body.set("songId", songId);
      if (tags) body.set("tags", tagText);
      return apiFetch(endpoint, { body });
    },
    onSuccess: async () => {
      setChosen(null);
      setConfirmed(false);
      setTagText("");
      setFileKey((key) => key + 1);
      await onSaved();
      toast.success(`${title} saved`);
    },
  });

  return (
    <form
      className="flex flex-col gap-4 rounded-lg border border-border p-4"
      onSubmit={(event) => {
        event.preventDefault();
        upload.mutate();
      }}
    >
      <div className="flex flex-col gap-1">
        <h3 className="font-medium">{title}</h3>
        {status ? <p className="text-sm text-muted-foreground">{status}</p> : null}
      </div>
      {canUpload && !open ? (
        <Button type="button" variant="outline" className="w-fit" aria-expanded={false} onClick={() => setOpen(true)}>
          {saved ? `Replace ${title}` : `Choose a file for ${title}`}
        </Button>
      ) : null}
      {canUpload && open ? (
        <>
          <FormField label="Label">
            {(field) => <Input {...field} value={label} onChange={(event) => setLabel(event.target.value)} />}
          </FormField>
          {tags ? (
            <FormField label="Tags" description="Separate tags with commas.">
              {(field) => <Input {...field} value={tagText} onChange={(event) => setTagText(event.target.value)} />}
            </FormField>
          ) : null}
          <FormField label={fileLabel}>
            {(field) => <Input key={fileKey} {...field} type="file" accept={accept} onChange={(event) => setChosen(event.target.files?.[0] ?? null)} />}
          </FormField>
          {options.length > 1 ? (
            <FormField label="Authorship">
              {(field) => (
                <NativeSelect {...field} value={chosenAuthorship} onChange={(event) => setChosenAuthorship(event.target.value)}>
                  {options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </FormField>
          ) : null}
          {confirmHuman ? (
            <Checkbox
              className="items-start"
              label="A person made this file, and AI was not used to create any part of it."
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
          ) : null}
          <FormError error={upload.error} />
          <Button type="submit" size="sm" className="w-fit" disabled={upload.isPending || !chosen}>
            {upload.isPending ? "Uploading…" : uploadLabel}
          </Button>
        </>
      ) : null}
    </form>
  );
}
