"use client";

import { FormEvent, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { readJson } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Profile = {
  displayName: string;
  birthDate: string | null;
  phone: string;
  emailOptIn: boolean;
  smsOptIn: boolean;
};

export function ProfileView() {
  const profile = useQuery({
    queryKey: ["profile"],
    queryFn: async () => readJson<{ profile: Profile }>(await fetch("/api/bff/profile")),
  });
  const [draft, setDraft] = useState<Profile | null>(null);
  const current = draft ?? profile.data?.profile ?? null;
  const save = useMutation({
    mutationFn: async (value: Profile) =>
      readJson(await fetch("/api/bff/profile", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(value),
      })),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (current) {
      save.mutate(current);
    }
  }

  if (!current) {
    return <p>{profile.isError ? profile.error.message : "Loading profile…"}</p>;
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
      <p className="text-sm text-muted-foreground">
        In-app messages always arrive. Email and text are extra. Text preferences are stored and not sent yet.
      </p>
      <Label htmlFor="display-name">Name</Label>
      <Input id="display-name" value={current.displayName} onChange={(event) => setDraft({ ...current, displayName: event.target.value })} />
      <Label htmlFor="birth-date">Birth date</Label>
      <Input id="birth-date" type="date" value={current.birthDate ?? ""} onChange={(event) => setDraft({ ...current, birthDate: event.target.value || null })} />
      <Label htmlFor="phone">Phone</Label>
      <Input id="phone" value={current.phone} onChange={(event) => setDraft({ ...current, phone: event.target.value })} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={current.emailOptIn} onChange={(event) => setDraft({ ...current, emailOptIn: event.target.checked })} />
        Also email me
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={current.smsOptIn} onChange={(event) => setDraft({ ...current, smsOptIn: event.target.checked })} />
        Also text me later
      </label>
      <Button type="submit">Save profile</Button>
      {save.isError ? <p role="alert">{save.error.message}</p> : null}
      {save.isSuccess ? <p>Saved.</p> : null}
    </form>
  );
}
