"use client";

import { Button } from "@/components/ui/button";
import { DualConfirmation } from "@/components/common/dual-confirmation";
import { FormError } from "@/components/common/form-field";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { SlotUpload } from "@/components/common/slot-upload";
import { UnsavedDraftProvider } from "@/components/common/unsaved-draft";
import { ErrorState, LoadingState } from "@/components/common/states";
import { useLabPackage } from "@/hooks/use-lab-package";
import { catalogLabel, workflowLabel } from "@/lib/lab-project";
import { queryKeys } from "@/lib/query-keys";

type DemoFile = { id: string; slot: string; songId: string | null; label: string; authorship: string };
type MissingSlot = { slot: string; songId: string | null; title: string };
type Demo = {
  workflowPhase: string;
  catalogStatus: string;
  canUpload: boolean;
  acceptAs: "owner" | "project_manager" | null;
  ownerAccepted: boolean;
  pmAccepted: boolean;
  files: DemoFile[];
  songs: Array<{ id: string; title: string }>;
  missing: MissingSlot[];
};

const SONG_SLOTS = [
  { slot: "melody_sheet", title: "Melody sheet", accept: "application/pdf,.pdf" },
  { slot: "demo_audio", title: "Demo recording", accept: "audio/*" },
  { slot: "backing_track", title: "Backing track", accept: "audio/*" },
] as const;

const HUMAN = { value: "human", label: "Human" };
const AI_DEMO = { value: "ai_demo", label: "AI demo" };

function savedStatus(file: DemoFile | undefined) {
  if (!file) return "Missing";
  return `Saved ${file.label} as ${file.authorship === "ai_demo" ? "AI demo" : "human"}`;
}

const SLOT_LABEL: Record<string, string> = {
  book: "Book",
  melody_sheet: "Melody sheet",
  demo_audio: "Demo recording",
  backing_track: "Backing track",
};

function stillNeeded(data: Demo) {
  const slots = (data.missing ?? []).map((item) =>
    item.slot === "book" ? "Book" : `${SLOT_LABEL[item.slot] ?? item.slot} for ${item.title}`,
  );
  return [
    ...slots,
    ...(data.ownerAccepted ? [] : ["Owner acceptance"]),
    ...(data.pmAccepted ? [] : ["Project manager acceptance"]),
  ];
}

export function DemoPackage({ projectId }: { projectId: string }) {
  const url = `/api/bff/lab-projects/${projectId}/demo-package`;
  const { query, refresh, accept, revoke } = useLabPackage<Demo>({
    queryKey: queryKeys.labProjects.demo(projectId),
    url,
    pick: (body) => body.demo as Demo,
  });

  if (query.isPending) return <LoadingState label="Loading the demo package…" />;
  if (!query.data) return <ErrorState error={query.error ?? new Error("This demo package is unavailable.")} />;
  const data = query.data;
  const accepted = data.acceptAs === "owner" ? data.ownerAccepted : data.pmAccepted;
  const who = data.acceptAs === "owner" ? "owner" : "project manager";
  const find = (slot: string, songId: string | null) =>
    data.files.find((file) => file.slot === slot && file.songId === songId);
  const endpoint = `/api/bff/lab-projects/${projectId}/demo-slots`;
  const gaps = stillNeeded(data);
  const blocked = (data.missing ?? []).length > 0;

  return (
    <PageContainer>
      <PageHeader
        title="Demo package"
        description={`${workflowLabel(data.workflowPhase)} · ${catalogLabel(data.catalogStatus)}`}
      />
      <UnsavedDraftProvider>
      <DualConfirmation verb="accepted" owner={data.ownerAccepted} manager={data.pmAccepted}>
        {gaps.length > 0 ? (
          <ul aria-label="Still needed" className="flex flex-col gap-1 text-sm">
            {gaps.map((gap) => (
              <li key={gap}>{gap}</li>
            ))}
          </ul>
        ) : null}
        {data.acceptAs && data.workflowPhase === "demo_creation" ? (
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
        slot="book"
        songId={null}
        title="Book"
        fileLabel="Book file"
        uploadLabel="Upload book"
        status={savedStatus(find("book", null))}
        canUpload={data.canUpload}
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
              fileLabel={`${title} for this song`}
              accept={slot === "melody_sheet" ? types : undefined}
              status={savedStatus(find(slot, song.id))}
              authorship={slot === "demo_audio" ? { options: [HUMAN, AI_DEMO], initial: "ai_demo" } : undefined}
              canUpload={data.canUpload}
              onSaved={refresh}
            />
          ))}
        </PageSection>
      ))}
      </UnsavedDraftProvider>
    </PageContainer>
  );
}
