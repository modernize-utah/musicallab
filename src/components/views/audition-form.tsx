"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/common/checkbox";
import { FormError, FormField } from "@/components/common/form-field";
import { PageContainer, PageHeader } from "@/components/common/page";
import { UnsavedDraftNotice } from "@/components/common/unsaved-draft";
import { apiFetch } from "@/lib/api";

const TWO_WEEKS = 14 * 24 * 60 * 60 * 1000;

export function AuditionForm({ licenseId }: { licenseId: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [opensAt, setOpensAt] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const [videoAllowed, setVideoAllowed] = useState(true);
  const [prompt, setPrompt] = useState("");
  const [required, setRequired] = useState(true);
  const draftDirty = Boolean(title.trim() || opensAt || closesAt || prompt.trim() || !videoAllowed || !required);
  const publish = useMutation({
    mutationFn: async () => {
      const opens = opensAt ? new Date(opensAt) : new Date();
      const closes = closesAt ? new Date(closesAt) : new Date(opens.getTime() + TWO_WEEKS);
      const body = await apiFetch<{ audition: { id: string } }>(`/api/bff/productions/${licenseId}/auditions`, {
        body: {
          title,
          opensAt: opens.toISOString(),
          closesAt: closes.toISOString(),
          videoAllowed,
          questions: prompt.trim() ? [{ prompt, required }] : [],
        },
      });
      return body.audition.id;
    },
    onSuccess: (auditionId) => {
      toast.success("Audition published");
      router.push(`/app/productions/${licenseId}/auditions/${auditionId}`);
    },
  });

  return (
    <PageContainer size="narrow">
      <PageHeader title="New audition" description="People apply with their performer profile, answers, and an optional video." />
      <UnsavedDraftNotice dirty={draftDirty} />
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          publish.mutate();
        }}
      >
        <FormField label="Title">
          {(field) => <Input {...field} required value={title} onChange={(event) => setTitle(event.target.value)} />}
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Opens" description="Leave empty to open now.">
            {(field) => <Input {...field} type="datetime-local" value={opensAt} onChange={(event) => setOpensAt(event.target.value)} />}
          </FormField>
          <FormField label="Closes" description="Leave empty to close two weeks after it opens.">
            {(field) => (
              <Input {...field} type="datetime-local" min={opensAt || undefined} value={closesAt} onChange={(event) => setClosesAt(event.target.value)} />
            )}
          </FormField>
        </div>
        <Checkbox label="Video allowed" checked={videoAllowed} onChange={(event) => setVideoAllowed(event.target.checked)} />
        <FormField label="Question" description="One question every applicant answers.">
          {(field) => <Input {...field} value={prompt} onChange={(event) => setPrompt(event.target.value)} />}
        </FormField>
        <Checkbox label="Answer required" checked={required} onChange={(event) => setRequired(event.target.checked)} />
        <FormError error={publish.error} />
        <Button type="submit" className="w-fit" disabled={publish.isPending}>
          Publish audition
        </Button>
      </form>
    </PageContainer>
  );
}
