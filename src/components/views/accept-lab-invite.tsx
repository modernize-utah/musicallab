"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { readJson } from "@/lib/api";
import { Button } from "@/components/ui/button";

export function AcceptLabInvite({ token }: { token: string }) {
  const router = useRouter();
  const accept = useMutation({
    mutationFn: async () =>
      readJson<{ projectId: string }>(
        await fetch("/api/bff/lab-projects/invites/accept", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ token }),
        }),
      ),
    onSuccess: (result) => {
      router.push(`/app/lab-projects/${result.projectId}`);
    },
  });

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Lab project invite</h1>
      {accept.error ? <p role="alert">{accept.error.message}</p> : null}
      <Button type="button" disabled={accept.isPending} onClick={() => accept.mutate()}>
        Accept invite
      </Button>
    </div>
  );
}
