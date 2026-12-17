import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import type { DeliveredScene } from "@/server/productions/script-delivery-service";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";

export function SceneReader({ licenseId, scene }: { licenseId: string; scene: DeliveredScene }) {
  const base = `/app/productions/${licenseId}`;
  return (
    <PageContainer>
      <PageHeader
        title={scene.title}
        description={scene.actTitle}
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <a href={`/api/bff/productions/${licenseId}/scenes/${scene.id}/download`}>Download this scene</a>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a href={`/api/bff/productions/${licenseId}/script/download`}>Download the script</a>
            </Button>
          </>
        }
      />
      <div className="flex flex-col gap-1 text-sm text-muted-foreground">
        {scene.locations.length ? <p>Locations: {scene.locations.join(", ")}</p> : null}
        {scene.characters.length ? <p>Characters: {scene.characters.join(", ")}</p> : null}
      </div>
      <div className="flex flex-col gap-2 leading-relaxed">
        {scene.lines.map((line, index) => (
          <p key={`${scene.id}-${index}`}>{line}</p>
        ))}
      </div>
      <PageSection title="Production notes">
        {scene.notes.length ? (
          scene.notes.map((note, index) => (
            <p key={`${scene.id}-note-${index}`} className="rounded-md bg-muted px-3 py-2 text-sm">
              {note}
            </p>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">No notes for this scene.</p>
        )}
      </PageSection>
      <nav aria-label="Scenes" className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
        {scene.previousId ? (
          <Button variant="ghost" asChild>
            <Link href={`${base}/scenes/${scene.previousId}`}>
              <ChevronLeftIcon />
              Previous
            </Link>
          </Button>
        ) : (
          <span />
        )}
        <Button variant="link" asChild>
          <Link href={`${base}/order-scripts`}>Order scripts</Link>
        </Button>
        {scene.nextId ? (
          <Button variant="ghost" asChild>
            <Link href={`${base}/scenes/${scene.nextId}`}>
              Next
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
