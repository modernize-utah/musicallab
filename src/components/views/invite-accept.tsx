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
  positions: string[];
  email: string;
  accountEmail: string;
  wrongAccount: boolean;
};

export function InviteAccept({ token }: { token: string }) {
  const preview = useQuery({
    queryKey: ["production-invite", token],
    queryFn: () => apiFetch<{ invite: Preview }>(`/api/bff/productions/invites/preview?token=${encodeURIComponent(token)}`),
    retry: false,
  });
  const accept = useMutation({
    mutationFn: async () => apiFetch<{ accepted: { licenseId: string } }>("/api/bff/productions/invites/accept", { method: "POST", body: { token } }),
  });
  if (preview.isPending) return <LoadingState label="Loading invite…" />;
  if (preview.isError || !preview.data) {
    return (
      <PageContainer size="narrow">
        <PageHeader title="Join this production" description="This invite cannot be accepted." />
        <ErrorState error={preview.error ?? new Error("This invite is no longer valid")} />
        <p className="text-sm">Ask the producer for a new invite, or sign in with the email address it was sent to.</p>
      </PageContainer>
    );
  }
  const invite = preview.data.invite;
  const licenseId = accept.data?.accepted.licenseId;
  return (
    <PageContainer size="narrow">
      <PageHeader
        title={`Join ${invite.title}`}
        description={`This invite is for ${invite.email} as ${invite.positions.map(humanize).join(", ")}.`}
      />
      <p className="text-sm">You are signed in as {invite.accountEmail || "an account with no email"}.</p>
      {invite.wrongAccount ? (
        <FormError error={`This invite is for a different email. Sign out and sign in as ${invite.email}.`} />
      ) : (
        <Button type="button" disabled={accept.isPending || accept.isSuccess} onClick={() => accept.mutate()}>
          {accept.isPending ? "Accepting…" : "Accept invite"}
        </Button>
      )}
      <FormError error={accept.error} />
      {accept.isSuccess ? (
        <div className="flex flex-col gap-2">
          <FormStatus message="You joined the production." />
          {licenseId ? (
            <Link className="underline underline-offset-4" href={`/app/productions/${licenseId}`}>
              Open {invite.title}
            </Link>
          ) : null}
        </div>
      ) : null}
    </PageContainer>
  );
}
