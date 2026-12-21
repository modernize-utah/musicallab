"use client";

import { Button } from "@/components/ui/button";
import { DualConfirmation } from "@/components/common/dual-confirmation";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { FormError } from "@/components/common/form-field";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { SlotUpload } from "@/components/common/slot-upload";
import { UnsavedDraftProvider } from "@/components/common/unsaved-draft";
import { useLabPackage } from "@/hooks/use-lab-package";
import { catalogLabel, workflowLabel } from "@/lib/lab-project";
import { queryKeys } from "@/lib/query-keys";

type BetaFile = { id: string; slot: string; songId: string | null; label: string; tags: string[] };
type MissingSlot = { slot: string; songId: string | null; title: string };
type Beta = {
  workflowPhase: string;
  catalogStatus: string;
  publicAvailable: boolean;
  canUpload: boolean;
  acceptAs: "owner" | "project_manager" | null;
  ownerAccepted: boolean;
  pmAccepted: boolean;
  files: BetaFile[];
  songs: Array<{ id: string; title: string }>;
  missing: MissingSlot[];
};

const PDF = "application/pdf,.pdf";

const SONG_SLOTS = [
  { slot: "arrangement", title: "Arrangement", accept: PDF },
  { slot: "rehearsal_score", title: "Rehearsal score", accept: PDF },
  { slot: "example_track", title: "Example track", accept: "audio/*" },
  { slot: "beta_backing_track", title: "Backing track", accept: "audio/*" },
  { slot: "arrangement_notation", title: "Notation", accept: undefined },
] as const;

const SLOT_LABEL: Record<string, string> = {
  beta_book: "Book",
  arrangement: "Arrangement",
  rehearsal_score: "Rehearsal score",
  example_track: "Example track",
  beta_backing_track: "Backing track",
};

function stillNeeded(data: Beta) {
  const slots = (data.missing ?? []).map((item) =>
    item.slot === "beta_book" ? "Book" : `${SLOT_LABEL[item.slot] ?? item.slot} for ${item.title}`,
  );
  return [
    ...slots,
    ...(data.ownerAccepted ? [] : ["Owner acceptance"]),
    ...(data.pmAccepted ? [] : ["Project manager acceptance"]),
  ];
}

export function BetaPackage({ projectId }: { projectId: string }) {
  const { query, refresh, accept, revoke } = useLabPackage<Beta>({
    queryKey: queryKeys.labProjects.beta(projectId),
    url: `/api/bff/lab-projects/${projectId}/beta-package`,
    pick: (body) => body.beta as Beta,
  });

  if (query.isPending) return <LoadingState label="Loading beta materials…" />;
  if (!query.data) return <ErrorState error={query.error ?? new Error("These beta materials are unavailable.")} />;
  const data = query.data;
  const accepted = data.acceptAs === "owner" ? data.ownerAccepted : data.pmAccepted;
  const who = data.acceptAs === "owner" ? "owner" : "project manager";
  const endpoint = `/api/bff/lab-projects/${projectId}/beta-slots`;
  const protectedFiles = data.files.filter((file) => file.slot === "protected");
  const gaps = stillNeeded(data);
  const blocked = (data.missing ?? []).length > 0;
  const filesIn = (slot: string, songId: string | null) =>
    data.files.filter((file) => file.slot === slot && file.songId === songId);
  const status = (slot: string, songId: string | null) => {
    const saved = filesIn(slot, songId);
    if (slot === "arrangement_notation") return saved.length ? saved.map((file) => file.label).join(", ") : "Optional";
    return saved[0] ? `Saved ${saved[0].label}` : "Missing";
  };

  return (
    <PageContainer>
      <PageHeader
        title="Beta materials"
        description={`${workflowLabel(data.workflowPhase)} · ${catalogLabel(data.catalogStatus)}`}
      />
      <p className="text-sm text-muted-foreground">
        The app will not generate these files. Demo audio cannot be reused here. Arrangements and tracks must be made by people.
      </p>
      <UnsavedDraftProvider>
      <DualConfirmation verb="accepted" owner={data.ownerAccepted} manager={data.pmAccepted}>
        {gaps.length > 0 ? (
          <ul aria-label="Still needed" className="flex flex-col gap-1 text-sm">
            {gaps.map((gap) => (
              <li key={gap}>{gap}</li>
            ))}
          </ul>
        ) : null}
        {data.acceptAs && data.workflowPhase === "beta_prep" ? (
          <>
            <Button type="button" disabled={blocked || accepted || accept.isPending} onClick={() => accept.mutate()}>
              {`Accept as ${who}`}
            </Button>
            {accepted ? (
              <Button type="button" variant="outline" disabled={revoke.isPending} onClick={() => revoke.mutate()}>
                {`Revoke as ${who}`}
              </Button>
            ) : null}
          </>
        ) : null}
      </DualConfirmation>
      <FormError error={accept.error ?? revoke.error} />
      <SlotUpload
        endpoint={endpoint}
        slot="beta_book"
        songId={null}
        title="Book"
        fileLabel="Book"
        accept={PDF}
        status={status("beta_book", null)}
        canUpload={data.canUpload}
        confirmHuman
        onSaved={refresh}
      />
      {data.songs.map((song) => (
        <PageSection key={song.id} title={song.title}>
          {SONG_SLOTS.map(({ slot, title, accept: types }) => (
            <SlotUpload
              key={slot}
              endpoint={endpoint}
              slot={slot}
              songId={song.id}
              title={title}
              fileLabel={`${title} for ${song.title}`}
              accept={types}
              status={status(slot, song.id)}
              canUpload={data.canUpload}
              confirmHuman
              onSaved={refresh}
            />
          ))}
        </PageSection>
      ))}
      <PageSection title="Protected assets" description="These do not block acceptance.">
        {protectedFiles.length ? (
          <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
            {protectedFiles.map((file) => (
              <li key={file.id}>
                {file.label}
                {file.tags.length ? ` · ${file.tags.join(", ")}` : ""}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No protected assets yet" />
        )}
        {data.canUpload ? (
          <SlotUpload
            endpoint={endpoint}
            slot="protected"
            songId={null}
            title="Protected asset"
            fileLabel="Protected asset"
            canUpload
            confirmHuman
            tags
            onSaved={refresh}
          />
        ) : null}
      </PageSection>
      </UnsavedDraftProvider>
    </PageContainer>
  );
}
