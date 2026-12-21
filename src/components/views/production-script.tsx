"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { useProductionScript } from "@/hooks/use-production";

function lastSceneKey(licenseId: string) {
  return `musical-lab:last-scene:${licenseId}`;
}

function subscribeLastScene(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

export function ProductionScript({ licenseId }: { licenseId: string }) {
  const script = useProductionScript(licenseId);
  const lastSceneId = useSyncExternalStore(
    subscribeLastScene,
    () => window.localStorage.getItem(lastSceneKey(licenseId)),
    () => null,
  );

  if (script.isPending) return <LoadingState label="Loading script…" />;
  if (!script.data) return <ErrorState error={script.error} retry={() => void script.refetch()} />;
  const data = script.data;
  const scenes = data.acts.flatMap((act) => act.scenes);
  const resume = scenes.find((scene) => scene.id === lastSceneId) ?? scenes[0];

  return (
    <PageContainer>
      <PageHeader title={data.title} description="The licensed script. It cannot be edited." />
      {resume ? (
        <p>
          <Link className="underline-offset-4 hover:underline" href={`/app/productions/${licenseId}/scenes/${resume.id}`}>
            {lastSceneId && resume.id === lastSceneId ? `Continue reading ${resume.title}` : `Start reading ${resume.title}`}
          </Link>
        </p>
      ) : null}
      <PageSection title="Characters">
        {data.characters.length ? (
          <ul className="flex flex-wrap gap-2 text-sm">
            {data.characters.map((character) => (
              <li key={character.sourceId} className="rounded-md bg-muted px-2.5 py-1">
                {character.name}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No characters listed.</p>
        )}
      </PageSection>
      {scenes.length === 0 ? (
        <EmptyState title="No scenes yet." description="This licensed script has no scenes to read." />
      ) : (
        data.acts.map((act) => (
          <PageSection key={act.title} title={act.title}>
            <ol className="flex flex-col gap-2">
              {act.scenes.map((scene) => (
                <li key={scene.id}>
                  <Link className="underline-offset-4 hover:underline" href={`/app/productions/${licenseId}/scenes/${scene.id}`}>
                    {scene.title}
                  </Link>
                </li>
              ))}
            </ol>
          </PageSection>
        ))
      )}
    </PageContainer>
  );
}
