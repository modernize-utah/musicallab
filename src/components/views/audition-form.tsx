"use client";

import { FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { readJson } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AuditionForm({ licenseId }: { licenseId: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [opensAt, setOpensAt] = useState("2020-01-01T00:00");
  const [closesAt, setClosesAt] = useState("2030-01-01T00:00");
  const [videoAllowed, setVideoAllowed] = useState(true);
  const [prompt, setPrompt] = useState("");
  const [required, setRequired] = useState(true);
  const publish = useMutation({
    mutationFn: async () => {
      const body = await readJson<{ audition: { id: string } }>(
        await fetch(`/api/bff/productions/${licenseId}/auditions`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            title,
            opensAt: new Date(opensAt).toISOString(),
            closesAt: new Date(closesAt).toISOString(),
            videoAllowed,
            questions: [{ prompt, required }],
          }),
        }),
      );
      return body.audition.id;
    },
    onSuccess: (auditionId) => {
      router.push(`/app/productions/${licenseId}/auditions/${auditionId}`);
    },
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    publish.mutate();
  }

  return (
    <main id="main" className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-6">
      <h1 className="text-3xl font-semibold">New audition</h1>
      <form className="flex flex-col gap-3" onSubmit={onSubmit}>
        <Label htmlFor="audition-title">Title</Label>
        <Input id="audition-title" value={title} onChange={(event) => setTitle(event.target.value)} />
        <Label htmlFor="opens-at">Opens</Label>
        <Input id="opens-at" type="datetime-local" value={opensAt} onChange={(event) => setOpensAt(event.target.value)} />
        <Label htmlFor="closes-at">Closes</Label>
        <Input id="closes-at" type="datetime-local" value={closesAt} onChange={(event) => setClosesAt(event.target.value)} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={videoAllowed} onChange={(event) => setVideoAllowed(event.target.checked)} />
          Video allowed
        </label>
        <Label htmlFor="question-prompt">Question</Label>
        <Input id="question-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={required} onChange={(event) => setRequired(event.target.checked)} />
          Required
        </label>
        <Button type="submit">Publish audition</Button>
        {publish.isError ? <p role="alert">{publish.error.message}</p> : null}
      </form>
    </main>
  );
}
