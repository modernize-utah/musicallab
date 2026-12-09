"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { readJson } from "@/lib/api";

type Membership = { role: string };

export function LabHome() {
  const membership = useQuery({
    queryKey: ["platform-me"],
    queryFn: async () => readJson<Membership>(await fetch("/api/bff/platform/me")),
  });

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Musical Lab</h1>
        <p className="text-sm text-muted-foreground">You are a member of Musical Lab.</p>
        <p className="text-sm">
          <Link className="underline underline-offset-4" href="/app/pitches">
            Your pitches
          </Link>
        </p>
      </div>
      {membership.isError ? <p role="alert">{membership.error.message}</p> : null}
      {membership.data?.role === "staff" ? (
        <section aria-label="Staff" className="rounded-lg border border-border p-4">
          <h2 className="text-base font-medium">Staff</h2>
          <p className="mt-1 text-sm text-muted-foreground">You can read every pitch.</p>
          <p className="mt-2 text-sm">
            <Link className="underline underline-offset-4" href="/app/staff/pitches">
              Pitch queue
            </Link>
          </p>
        </section>
      ) : null}
    </div>
  );
}
