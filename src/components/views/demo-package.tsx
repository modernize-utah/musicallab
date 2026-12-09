"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { readJson } from "@/lib/api";
import { catalogLabel, workflowLabel } from "@/lib/lab-project";

type Missing = { slot: string; songId: string | null; title: string };
type DemoFile = { id: string; slot: string; songId: string | null; label: string; authorship: string };
type Demo = {
  workflowPhase: string;
  catalogStatus: string;
  canUpload: boolean;
  acceptAs: "owner" | "project_manager" | null;
  ownerAccepted: boolean;
  pmAccepted: boolean;
  missing: Missing[];
  files: DemoFile[];
  songs: Array<{ id: string; title: string }>;
};

const slotLabels: Record<string, string> = {
  book: "Book",
  melody_sheet: "Melody sheet",
  demo_audio: "Demo recording",
  backing_track: "Backing track",
};

function filled(demo: Demo, slot: string, songId: string | null) {
  return demo.files.find((file) => file.slot === slot && file.songId === songId);
}

export function DemoPackage({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const demo = useQuery({
    queryKey: ["demo-package", projectId],
    queryFn: async () => {
      const body = await readJson<{ demo: Demo }>(await fetch(`/api/bff/lab-projects/${projectId}/demo-package`));
      return body.demo;
    },
  });

  function refresh() {
    return queryClient.invalidateQueries({ queryKey: ["demo-package", projectId] });
  }

  const accept = useMutation({
    mutationFn: async () => readJson(await fetch(`/api/bff/lab-projects/${projectId}/demo-package/accept`, { method: "POST" })),
    onSuccess: () => refresh(),
  });
  const revoke = useMutation({
    mutationFn: async () => readJson(await fetch(`/api/bff/lab-projects/${projectId}/demo-package/revoke`, { method: "POST" })),
    onSuccess: () => refresh(),
  });

  if (demo.isLoading) return <p className="text-sm text-muted">Loading the demo package…</p>;
  if (!demo.data) return <p className="text-sm text-danger">This demo package is unavailable.</p>;
  const data = demo.data;
  const accepted = data.acceptAs === "owner" ? data.ownerAccepted : data.pmAccepted;

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-3xl font-semibold">Demo package</h1>
        <p className="mt-2 text-sm text-muted">
          {workflowLabel(data.workflowPhase)} · {catalogLabel(data.catalogStatus)}
        </p>
        <p className="mt-1 text-sm text-muted">
          Owner {data.ownerAccepted ? "accepted" : "has not accepted"} · Project manager {data.pmAccepted ? "accepted" : "has not accepted"}
        </p>
      </div>
      <SlotUpload projectId={projectId} slot="book" songId={null} title="Book" file={filled(data, "book", null)} canUpload={data.canUpload} onSaved={refresh} />
      {data.songs.map((song) => (
        <section key={song.id} className="grid gap-4">
          <h2 className="text-xl font-semibold">{song.title}</h2>
          {(["melody_sheet", "demo_audio", "backing_track"] as const).map((slot) => (
            <SlotUpload
              key={slot}
              projectId={projectId}
              slot={slot}
              songId={song.id}
              title={slotLabels[slot]}
              file={filled(data, slot, song.id)}
              canUpload={data.canUpload}
              onSaved={refresh}
            />
          ))}
        </section>
      ))}
      {data.acceptAs && data.workflowPhase === "demo_creation" ? (
        <div className="flex gap-3">
          <Button type="button" disabled={accepted || accept.isPending} onClick={() => accept.mutate()}>
            {data.acceptAs === "owner" ? "Accept as owner" : "Accept as project manager"}
          </Button>
          {accepted ? (
            <Button type="button" variant="outline" disabled={revoke.isPending} onClick={() => revoke.mutate()}>
              {data.acceptAs === "owner" ? "Revoke as owner" : "Revoke as project manager"}
            </Button>
          ) : null}
        </div>
      ) : null}
      {accept.error ? <p className="text-sm text-danger">{accept.error.message}</p> : null}
    </div>
  );
}

function SlotUpload({
  projectId,
  slot,
  songId,
  title,
  file,
  canUpload,
  onSaved,
}: {
  projectId: string;
  slot: string;
  songId: string | null;
  title: string;
  file: DemoFile | undefined;
  canUpload: boolean;
  onSaved: () => Promise<void>;
}) {
  const [label, setLabel] = useState(title);
  const [authorship, setAuthorship] = useState(slot === "demo_audio" ? "ai_demo" : "human");
  const [chosen, setChosen] = useState<File | null>(null);
  const upload = useMutation({
    mutationFn: async () => {
      if (!chosen) throw new Error("Choose a file");
      const body = new FormData();
      body.set("file", chosen);
      body.set("slot", slot);
      body.set("label", label);
      body.set("authorship", authorship);
      if (songId) body.set("songId", songId);
      return readJson(await fetch(`/api/bff/lab-projects/${projectId}/demo-slots`, { method: "POST", body }));
    },
    onSuccess: () => onSaved(),
  });
  const inputName = songId ? `${title} for this song` : "Book file";
  return (
    <form
      className="grid gap-3 rounded-lg border border-line p-4"
      onSubmit={(event) => {
        event.preventDefault();
        upload.mutate();
      }}
    >
      <h3 className="font-medium">{title}</h3>
      {file ? (
        <p className="text-sm text-muted">
          Saved {file.label} as {file.authorship === "ai_demo" ? "AI demo" : "human"}
        </p>
      ) : (
        <p className="text-sm text-muted">Missing</p>
      )}
      {canUpload ? (
        <>
          <label className="grid gap-1 text-sm">
            Label
            <input className="rounded-md border border-line px-3 py-2" value={label} onChange={(event) => setLabel(event.target.value)} />
          </label>
          <label className="grid gap-1 text-sm">
            {inputName}
            <input
              className="text-sm"
              type="file"
              accept={slot === "melody_sheet" ? "application/pdf,.pdf" : undefined}
              onChange={(event) => setChosen(event.target.files?.[0] ?? null)}
            />
          </label>
          <label className="grid gap-1 text-sm">
            Authorship
            <select className="rounded-md border border-line px-3 py-2" value={authorship} onChange={(event) => setAuthorship(event.target.value)}>
              <option value="human">Human</option>
              {slot === "demo_audio" ? <option value="ai_demo">AI demo</option> : null}
            </select>
          </label>
          <Button type="submit" size="sm" disabled={upload.isPending || !chosen}>
            {slot === "book" ? "Upload book" : `Upload ${title.toLowerCase()}`}
          </Button>
        </>
      ) : null}
      {upload.error ? <p className="text-sm text-danger">{upload.error.message}</p> : null}
    </form>
  );
}
