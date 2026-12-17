"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/common/page";

export function AcceptLabInvite({ token }: { token: string }) {
  const router = useRouter();
  const accept = useMutation({
    mutationFn: async () =>
      apiFetch<{ projectId: string }>("/api/bff/lab-projects/invites/accept", { method: "POST", body: { token } }),
    onSuccess: (result) => {
      router.push(`/app/lab-projects/${result.projectId}`);
    },
  });

  return (
    <PageContainer>
      <PageHeader title="Lab project invite" />
      {accept.error ? <p role="alert">{accept.error.message}</p> : null}
      <Button type="button" disabled={accept.isPending} onClick={() => accept.mutate()}>
        Accept invite
      </Button>
    </PageContainer>
  );
}
