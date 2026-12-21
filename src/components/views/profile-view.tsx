"use client";

import { FormEvent, useState } from "react";
import { useTenantDraftDirty } from "@/hooks/use-tenant-draft-dirty";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox, CheckboxGroup } from "@/components/common/checkbox";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { ErrorState, LoadingState } from "@/components/common/states";

type Profile = {
  displayName: string;
  birthDate: string | null;
  phone: string;
  emailOptIn: boolean;
  smsOptIn: boolean;
};

export function ProfileView() {
  const profile = useQuery({
    queryKey: queryKeys.profile,
    queryFn: () => apiFetch<{ profile: Profile }>("/api/bff/profile"),
  });
  const [draft, setDraft] = useState<Profile | null>(null);
  const saved = profile.data?.profile ?? null;
  const current = draft ?? saved;
  const dirty = Boolean(
    draft &&
      saved &&
      (draft.displayName !== saved.displayName ||
        draft.birthDate !== saved.birthDate ||
        draft.phone !== saved.phone ||
        draft.emailOptIn !== saved.emailOptIn ||
        draft.smsOptIn !== saved.smsOptIn),
  );
  useTenantDraftDirty(dirty);
  const save = useMutation({
    mutationFn: (value: Profile) => apiFetch("/api/bff/profile", { method: "PUT", body: value }),
    onSuccess: () => toast.success("Profile saved"),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (current) save.mutate(current);
  }

  if (profile.isError) return <ErrorState error={profile.error} retry={() => void profile.refetch()} />;
  if (!current) return <LoadingState label="Loading profile…" />;

  return (
    <PageContainer size="narrow">
      <PageHeader
        title="Profile"
        description="In-app messages always arrive. Email and text are extra. Text preferences are stored and not sent yet."
      />
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <FormField label="Name">
          {(field) => (
            <Input {...field} value={current.displayName} onChange={(event) => setDraft({ ...current, displayName: event.target.value })} />
          )}
        </FormField>
        <FormField label="Birth date" description="Used to apply the production's rules for minors.">
          {(field) => (
            <Input
              {...field}
              type="date"
              value={current.birthDate ?? ""}
              onChange={(event) => setDraft({ ...current, birthDate: event.target.value || null })}
            />
          )}
        </FormField>
        <FormField label="Phone">
          {(field) => (
            <Input {...field} type="tel" autoComplete="tel" value={current.phone} onChange={(event) => setDraft({ ...current, phone: event.target.value })} />
          )}
        </FormField>
        <CheckboxGroup legend="Notifications">
          <Checkbox label="In-app notices" checked disabled readOnly />
          <Checkbox
            label="Also email me"
            checked={current.emailOptIn}
            onChange={(event) => setDraft({ ...current, emailOptIn: event.target.checked })}
          />
          <Checkbox
            label="Also text me later"
            checked={current.smsOptIn}
            onChange={(event) => setDraft({ ...current, smsOptIn: event.target.checked })}
          />
          <ChatSwitch />
        </CheckboxGroup>
        <FormError error={save.error} />
        <FormStatus message={save.isSuccess ? "Saved." : null} />
        <Button type="submit" className="w-fit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save profile"}
        </Button>
      </form>
      <SkillFields />
      <PerformerFields />
    </PageContainer>
  );
}

function ChatSwitch() {
  const queryClient = useQueryClient();
  const preference = useQuery({
    queryKey: queryKeys.chatOptIn,
    queryFn: () => apiFetch<{ enabled: boolean }>("/api/bff/me/chat-opt-in"),
  });
  const toggle = useMutation({
    mutationFn: (enabled: boolean) => apiFetch<{ enabled: boolean }>("/api/bff/me/chat-opt-in", { method: "PUT", body: { enabled } }),
    onMutate: async (enabled) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.chatOptIn });
      const previous = queryClient.getQueryData<{ enabled: boolean }>(queryKeys.chatOptIn);
      queryClient.setQueryData(queryKeys.chatOptIn, { enabled });
      return { previous };
    },
    onError: (_error, _enabled, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.chatOptIn, context.previous);
    },
    onSuccess: (_result, enabled) => queryClient.setQueryData(queryKeys.chatOptIn, { enabled }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.chatOptIn }),
  });
  const known = preference.isSuccess;
  const checked = known ? preference.data.enabled : false;
  const note = preference.isPending
    ? "Checking chat preference."
    : preference.isError
      ? "Chat preference is unknown."
      : toggle.isSuccess
        ? toggle.variables
          ? "Chat is on."
          : "Chat is off."
        : known && !checked
          ? "Chat is off."
          : null;

  return (
    <>
      <Checkbox
        label="Chat"
        checked={checked}
        disabled={!known || toggle.isPending}
        onChange={(event) => {
          toggle.mutate(event.target.checked);
        }}
      />
      <FormError error={toggle.error} />
      <FormStatus message={note} />
    </>
  );
}

function SkillFields() {
  const skills = useQuery({
    queryKey: queryKeys.skills,
    queryFn: () =>
      apiFetch<{ profile: { skills: string[]; availability: string; hourlyRateCents: number | null } | null }>("/api/bff/me/skills"),
  });
  const [draft, setDraft] = useState<{ skills: string; availability: string; hourlyRate: string } | null>(null);
  const loaded = skills.data?.profile;
  const current = draft ?? {
    skills: loaded?.skills.join(", ") ?? "",
    availability: loaded?.availability ?? "",
    hourlyRate: loaded?.hourlyRateCents == null ? "" : (loaded.hourlyRateCents / 100).toFixed(2),
  };
  const save = useMutation({
    mutationFn: () =>
      apiFetch("/api/bff/me/skills", {
        method: "PUT",
        body: {
          skills: current.skills.split(",").map((skill) => skill.trim()).filter(Boolean),
          availability: current.availability,
          hourlyRateCents: current.hourlyRate.trim() ? Math.round(Number(current.hourlyRate) * 100) : null,
        },
      }),
    onSuccess: () => toast.success("Skills saved"),
  });
  if (skills.isPending) return <LoadingState label="Loading skills…" rows={2} />;
  if (skills.isError) return <ErrorState error={skills.error} retry={() => void skills.refetch()} />;

  return (
    <PageSection title="Skills" description="Shown to lab projects looking for help.">
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <FormField label="Skills" description="Separate skills with commas.">
          {(field) => <Input {...field} value={current.skills} onChange={(event) => setDraft({ ...current, skills: event.target.value })} />}
        </FormField>
        <FormField label="Availability">
          {(field) => (
            <Input {...field} value={current.availability} onChange={(event) => setDraft({ ...current, availability: event.target.value })} />
          )}
        </FormField>
        <FormField label="Hourly rate" description="In dollars. Leave blank to volunteer.">
          {(field) => (
            <Input
              {...field}
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              value={current.hourlyRate}
              onChange={(event) => setDraft({ ...current, hourlyRate: event.target.value })}
            />
          )}
        </FormField>
        <FormError error={save.error} />
        <Button type="submit" className="w-fit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save skills"}
        </Button>
      </form>
    </PageSection>
  );
}

function PerformerFields() {
  const profile = useQuery({
    queryKey: queryKeys.performer,
    queryFn: () => apiFetch<{ profile: { vocalRange: string; training: string; interests: string } }>("/api/bff/me/performer-profile"),
  });
  const [fields, setFields] = useState<{ vocalRange: string; training: string; interests: string } | null>(null);
  const loaded = profile.data?.profile;
  const current = fields ?? loaded ?? { vocalRange: "", training: "", interests: "" };
  const save = useMutation({
    mutationFn: () => apiFetch("/api/bff/me/performer-profile", { method: "PUT", body: current }),
  });
  if (profile.isPending) return <LoadingState label="Loading performer profile…" rows={2} />;
  if (profile.isError) return <ErrorState error={profile.error} retry={() => void profile.refetch()} />;
  return (
    <PageSection title="Performer profile" description="Shown to the productions you audition for.">
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <FormField label="Vocal range">
          {(field) => <Input {...field} value={current.vocalRange} onChange={(event) => setFields({ ...current, vocalRange: event.target.value })} />}
        </FormField>
        <FormField label="Training">
          {(field) => <Input {...field} value={current.training} onChange={(event) => setFields({ ...current, training: event.target.value })} />}
        </FormField>
        <FormField label="Interests">
          {(field) => <Input {...field} value={current.interests} onChange={(event) => setFields({ ...current, interests: event.target.value })} />}
        </FormField>
        <FormError error={save.error} />
        <FormStatus message={save.isSuccess ? "Saved vocal range." : null} />
        <Button type="submit" className="w-fit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save performer profile"}
        </Button>
      </form>
      <MediaField />
    </PageSection>
  );
}

function MediaField() {
  const media = useQuery({
    queryKey: queryKeys.profileMedia,
    queryFn: () => apiFetch<{ media: Array<{ id: string; kind: string; url: string }> }>("/api/bff/me/profile-media"),
  });
  const [file, setFile] = useState<File | null>(null);
  const upload = useMutation({
    mutationFn: () => {
      if (!file) throw new Error("Choose a photo or audio file");
      const body = new FormData();
      body.set("file", file);
      body.set("kind", file.type.startsWith("audio/") ? "audio" : "image");
      return apiFetch("/api/bff/me/profile-media", { body });
    },
  });
  if (media.isPending) return <LoadingState label="Loading media…" rows={1} />;
  if (media.isError) return <ErrorState error={media.error} retry={() => void media.refetch()} />;
  return (
    <div className="flex flex-col gap-4">
      {media.data?.media.length ? (
        <ul className="text-sm">
          {media.data.media.map((item) => (
            <li key={item.id}>{item.kind}</li>
          ))}
        </ul>
      ) : null}
      <FormField label="Photo or audio">
        {(field) => <Input {...field} type="file" accept="image/*,audio/*" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />}
      </FormField>
      <FormError error={upload.error} />
      <FormStatus message={upload.isSuccess ? "Media saved." : null} />
      <Button type="button" variant="outline" className="w-fit" disabled={upload.isPending} onClick={() => upload.mutate()}>
        {upload.isPending ? "Uploading…" : "Add media"}
      </Button>
    </div>
  );
}
