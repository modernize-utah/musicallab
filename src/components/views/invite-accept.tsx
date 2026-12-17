"use client";

import { useMutation } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/common/page";

export function InviteAccept({ token }: { token: string }) {
  const accept = useMutation({
    mutationFn: async () =>
      apiFetch("/api/bff/productions/invites/accept", { method: "POST", body: { token } }),
  });
  return (
    <PageContainer size="narrow">
      <PageHeader title="Join this production" />
      <Button type="button" onClick={() => accept.mutate()}>Accept invite</Button>
      {accept.isError ? <p role="alert">{accept.error.message}</p> : null}
      {accept.isSuccess ? <p>You joined the production.</p> : null}
    </PageContainer>
  );
}
