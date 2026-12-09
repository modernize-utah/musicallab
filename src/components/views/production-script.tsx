"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { readJson } from "@/lib/api";

type Script = {
  title: string;
  characters: Array<{ sourceId: string; name: string }>;
  acts: Array<{ title: string; scenes: Array<{ id: string; title: string; lines: Array<{ rendered: string }> }> }>;
};

export function ProductionScript({ licenseId }: { licenseId: string }) {
  const script = useQuery({
    queryKey: ["production-script", licenseId],
    queryFn: async () => {
      const response = await fetch(`/api/bff/productions/${licenseId}/script`);
      if (response.status === 404) return null;
      return readJson<{ script: Script }>(response).then((body) => body.script);
    },
  });
  if (script.isLoading) return <p>Loading production…</p>;
  if (!script.data) return <p>Production was not found.</p>;
  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-8">
      <h1 className="text-3xl font-semibold">{script.data.title}</h1>
      <Link href={`/app/productions/${licenseId}/people`}>People</Link>
      <Link href={`/app/productions/${licenseId}/auditions/new`}>Auditions</Link>
      <Link href={`/app/productions/${licenseId}/casts`}>Casts</Link>
      <Link href={`/app/productions/${licenseId}/schedule`}>Schedule</Link>
      <Link href={`/app/productions/${licenseId}/announce`}>Announcements</Link>
      <Link href={`/app/productions/${licenseId}/chat`}>Chat</Link>
      <Link href={`/app/productions/${licenseId}/tickets`}>Tickets</Link>
      <ul>
        {script.data.characters.map((character) => (
          <li key={character.sourceId}>{character.name}</li>
        ))}
      </ul>
      {script.data.acts.map((act) => (
        <section key={act.title}>
          <h2>{act.title}</h2>
          {act.scenes.map((scene) => (
            <div key={scene.id}>
              <h3>
                <Link href={`/app/productions/${licenseId}/scenes/${scene.id}`}>{scene.title}</Link>
              </h3>
              {scene.lines.map((line, index) => (
                <p key={`${scene.title}-${index}`}>{line.rendered}</p>
              ))}
            </div>
          ))}
        </section>
      ))}
    </main>
  );
}
