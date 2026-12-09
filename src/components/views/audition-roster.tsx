"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { readJson } from "@/lib/api";

type Application = { id: string; userId: string; status: string };

export function AuditionRoster({ licenseId, auditionId }: { licenseId: string; auditionId: string }) {
  const list = useQuery({
    queryKey: ["audition-applications", auditionId],
    queryFn: async () => readJson<{ applications: Application[] }>(await fetch(`/api/bff/auditions/${auditionId}/applications`)),
  });
  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
      <h1 className="text-3xl font-semibold">Audition</h1>
      <Link href={`/app/auditions/${auditionId}/apply`}>Apply</Link>
      <Link href={`/app/productions/${licenseId}/casts`}>Casts</Link>
      {list.isError ? <p role="alert">{list.error.message}</p> : null}
      {!list.data ? <p>Loading applications…</p> : null}
      {list.data && list.data.applications.length === 0 ? <p>No applications yet.</p> : null}
      <ul>
        {list.data?.applications.map((application) => (
          <li key={application.id}>
            <Link href={`/app/productions/${licenseId}/auditions/${auditionId}/applications/${application.id}`}>
              {application.userId}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
