"use client";

import { useMutation } from "@tanstack/react-query";
import { readJson } from "@/lib/api";
import { Button } from "@/components/ui/button";

export function InviteAccept({ token }: { token: string }) {
  const accept = useMutation({
    mutationFn: async () =>
      readJson(
        await fetch("/api/bff/productions/invites/accept", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ token }),
        }),
      ),
  });
  return (
    <main id="main" className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-6">
      <h1 className="text-3xl font-semibold">Join this production</h1>
      <Button type="button" onClick={() => accept.mutate()}>Accept invite</Button>
      {accept.isError ? <p role="alert">{accept.error.message}</p> : null}
      {accept.isSuccess ? <p>You joined the production.</p> : null}
    </main>
  );
}
