"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import type { DeliveredScene } from "@/server/productions/script-delivery-service";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";

function lastSceneKey(licenseId: string) {
  return `musical-lab:last-scene:${licenseId}`;
}

function ScriptLine({ line, characters }: { line: string; characters: string[] }) {
  const speaker = characters.find((name) => line === name || line.startsWith(`${name} `) || line.startsWith(`${name}:`));
  if (!speaker) return <p className="text-base leading-7">{line}</p>;
  return (
    <p className="text-base leading-7">
      <span className="font-semibold">{speaker}</span>
      {line.slice(speaker.length)}
    </p>
  );
}

export function SceneReader({ licenseId, scene }: { licenseId: string; scene: DeliveredScene }) {
  const base = `/app/productions/${licenseId}`;

  useEffect(() => {
    window.localStorage.setItem(lastSceneKey(licenseId), scene.id);
  }, [licenseId, scene.id]);

  return (
    <PageContainer>
      <PageHeader
        title={scene.title}
        description={scene.actTitle}
        back={{ href: base, label: "Script" }}
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <a href={`/api/bff/productions/${licenseId}/scenes/${scene.id}/download`}>Download {scene.title} as PDF</a>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a href={`/api/bff/productions/${licenseId}/script/download`}>Download the full script as PDF</a>
            </Button>
          </>
        }
      />
      <div className="flex flex-col gap-1 text-sm text-muted-foreground">
        {scene.locations.length ? <p>Locations: {scene.locations.join(", ")}</p> : null}
        {scene.characters.length ? <p>Characters: {scene.characters.join(", ")}</p> : null}
      </div>
      <article className="flex max-w-prose flex-col gap-3">
        {scene.lines.map((line, index) => (
          <ScriptLine key={`${scene.id}-${index}`} line={line} characters={scene.characters} />
        ))}
      </article>
      {scene.notes.length ? (
        <PageSection title="Production notes">
          {scene.notes.map((note, index) => (
            <p key={`${scene.id}-note-${index}`} className="text-sm leading-6 text-muted-foreground">
              {note}
            </p>
          ))}
        </PageSection>
      ) : null}
      <nav
        aria-label="Scenes"
        className="sticky bottom-0 flex flex-wrap items-center justify-between gap-2 border-t border-border bg-background py-3"
      >
        {scene.previousId && scene.previousTitle ? (
          <Button variant="ghost" className="min-h-11" asChild>
            <Link href={`${base}/scenes/${scene.previousId}`}>
              <ChevronLeftIcon />
              Previous: {scene.previousTitle}
            </Link>
          </Button>
        ) : (
          <span />
        )}
        <Button variant="link" asChild>
          <Link href={`${base}/order-scripts`}>Order scripts</Link>
        </Button>
        {scene.nextId && scene.nextTitle ? (
          <Button variant="ghost" className="min-h-11" asChild>
            <Link href={`${base}/scenes/${scene.nextId}`}>
              Next: {scene.nextTitle}
              <ChevronRightIcon />
            </Link>
          </Button>
        ) : (
          <span />
        )}
      </nav>
    </PageContainer>
  );
}
