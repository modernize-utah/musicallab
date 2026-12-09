"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { readJson } from "@/lib/api";

type Production = { id: string; title: string; companyName: string; status: string };

export function ProductionsList() {
  const list = useQuery({
    queryKey: ["productions"],
    queryFn: async () => readJson<{ productions: Production[] }>(await fetch("/api/bff/productions")),
  });
  const productions = list.data?.productions ?? [];
  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-8">
      <h1 className="text-3xl font-semibold">Productions</h1>
      {productions.length === 0 ? <p>No productions yet.</p> : null}
      <ul className="flex flex-col gap-2">
        {productions.map((production) => (
          <li key={production.id}>
            <Link href={`/app/productions/${production.id}`}>
              {production.title} · {production.companyName}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
