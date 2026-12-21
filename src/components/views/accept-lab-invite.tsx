"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/common/page";
import { FormError, FormStatus } from "@/components/common/form-field";
import { ErrorState, LoadingState } from "@/components/common/states";
import { humanize } from "@/components/common/status-badge";

type Preview = {
  title: string;
  role: string;
  email: string;
  accountEmail: string;
  wrongAccount: boolean;
};

export function AcceptLabInvite({ token }: { token: string }) {
  const preview = useQuery({
    queryKey: ["lab-invite", token],
    queryFn: () => apiFetch<{ invite: Preview }>(`/api/bff/lab-projects/invites/preview?token=${encodeURIComponent(token)}`),
    retry: false,
  });
  const accept = useMutation({
    mutationFn: async () => apiFetch<{ projectId: string }>("/api/bff/lab-projects/invites/accept", { method: "POST", body: { token } }),
  });
  if (preview.isPending) return <LoadingState label="Loading invite…" />;
  if (preview.isError || !preview.data) {
    return (
      <PageContainer>
        <PageHeader title="Lab project invite" description="This invite cannot be accepted." />
        <ErrorState error={preview.error ?? new Error("This invite is no longer valid")} />
        <p className="text-sm">
          Ask for a new invite, or <Link className="underline underline-offset-4" href="/sign-in?callbackUrl=/app">sign in</Link> with the invited email.
        </p>
      </PageContainer>
    );
  }
  const invite = preview.data.invite;
  return (
    <PageContainer>
      <PageHeader title={`Join ${invite.title}`} description={`This invite is for ${invite.email} as ${humanize(invite.role)}.`} />
      <p className="text-sm">You are signed in as {invite.accountEmail || "an account with no email"}.</p>
      {invite.wrongAccount ? (
        <FormError error="Sign in with the invited email address." />
      ) : (
        <Button type="button" disabled={accept.isPending} onClick={() => accept.mutate()}>
          {accept.isPending ? "Accepting…" : "Accept invite"}
        </Button>
      )}
      <FormError error={accept.error} />
      {accept.isSuccess ? (
        <div className="flex flex-col gap-2">
          <FormStatus message={`You joined ${invite.title}.`} />
          <Link className="underline underline-offset-4" href={`/app/lab-projects/${accept.data?.projectId ?? ""}`}>
            Open {invite.title}
          </Link>
        </div>
      ) : null}
    </PageContainer>
  );
}
