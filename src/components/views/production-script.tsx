"use client";

import Link from "next/link";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { ErrorState, LoadingState } from "@/components/common/states";
import { useProductionScript } from "@/hooks/use-production";

export function ProductionScript({ licenseId }: { licenseId: string }) {
  const script = useProductionScript(licenseId);
  if (script.isPending) return <LoadingState label="Loading production…" />;
  if (!script.data) return <ErrorState error={script.error} retry={() => void script.refetch()} />;
  const data = script.data;
  return (
    <PageContainer>
      <PageHeader title={data.title} description="The licensed script. It cannot be edited." />
      <PageSection title="Characters">
        <ul className="flex flex-wrap gap-2 text-sm">
          {data.characters.map((character) => (
            <li key={character.sourceId} className="rounded-md bg-muted px-2.5 py-1">
              {character.name}
            </li>
          ))}
        </ul>
      </PageSection>
      {data.acts.map((act) => (
        <PageSection key={act.title} title={act.title}>
          {act.scenes.map((scene) => (
            <article key={scene.id} className="flex flex-col gap-2">
              <h3 className="text-base font-medium">
                <Link className="underline-offset-4 hover:underline" href={`/app/productions/${licenseId}/scenes/${scene.id}`}>
                  {scene.title}
                </Link>
              </h3>
              <div className="flex flex-col gap-1 text-sm leading-relaxed">
                {scene.lines.map((line, index) => (
                  <p key={`${scene.id}-${index}`}>{line.rendered}</p>
                ))}
              </div>
            </article>
          ))}
        </PageSection>
      ))}
    </PageContainer>
  );
}
