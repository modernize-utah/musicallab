"use client";

import { FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { readJson } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function ApplyView({ needId, token }: { needId: string; token?: string }) {
  const [description, setDescription] = useState("");
  const [guardianEmail, setGuardianEmail] = useState("");
  const [link, setLink] = useState("");
  const submit = useMutation({
    mutationFn: async () =>
      readJson(await fetch("/api/bff/proposals", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          needId,
          token,
          description,
          guardianEmail,
          links: link.trim() ? [link.trim()] : [],
          evidenceCount: 0,
        }),
      })),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    submit.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">Apply</h1>
      <p className="text-sm text-muted-foreground">
        Add a link or file evidence of your singing, or wait for a staff recommendation. Anyone under 18 needs a parent or guardian email.
      </p>
      <Label htmlFor="proposal">How you can fulfill this need</Label>
      <Textarea id="proposal" value={description} onChange={(event) => setDescription(event.target.value)} required />
      <Label htmlFor="evidence-link">Evidence link</Label>
      <Input id="evidence-link" value={link} onChange={(event) => setLink(event.target.value)} placeholder="https://" />
      <Label htmlFor="guardian">Guardian email, if you are under 18</Label>
      <Input id="guardian" type="email" value={guardianEmail} onChange={(event) => setGuardianEmail(event.target.value)} />
      <Button type="submit">Submit application</Button>
      {submit.isError ? <p role="alert">{submit.error.message}</p> : null}
      {submit.isSuccess ? <p>Application submitted.</p> : null}
    </form>
  );
}
