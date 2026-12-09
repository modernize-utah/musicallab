"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { readJson } from "@/lib/api";
import { catalogLabel, workflowLabel } from "@/lib/lab-project";

type Missing = { slot: string; songId: string | null; title: string };
type BetaFile = { id: string; slot: string; songId: string | null; label: string; tags: string[] };
type Beta = {
  workflowPhase: string;
  catalogStatus: string;
  publicAvailable: boolean;
  canUpload: boolean;
  acceptAs: "owner" | "project_manager" | null;
  ownerAccepted: boolean;
  pmAccepted: boolean;
  missing: Missing[];
  files: BetaFile[];
  songs: Array<{ id: string; title: string }>;
};

const slotLabels: Record<string, string> = {
  beta_book: "Book",
  arrangement: "Arrangement",
  arrangement_notation: "Notation",
  rehearsal_score: "Rehearsal score",
  example_track: "Example track",
  beta_backing_track: "Backing track",
  protected: "Protected asset",
};

function filled(beta: Beta, slot: string, songId: string | null) {
  return beta.files.find((file) => file.slot === slot && file.songId === songId);
}

export function BetaPackage({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const beta = useQuery({
    queryKey: ["beta-package", projectId],
    queryFn: async () => {
      const body = await readJson<{ beta: Beta }>(await fetch(`/api/bff/lab-projects/${projectId}/beta-package`));
      return body.beta;
    },
  });

  function refresh() {
    return queryClient.invalidateQueries({ queryKey: ["beta-package", projectId] });
  }

  const accept = useMutation({
    mutationFn: async () => readJson(await fetch(`/api/bff/lab-projects/${projectId}/beta-package/accept`, { method: "POST" })),
    onSuccess: () => refresh(),
  });
  const revoke = useMutation({
    mutationFn: async () => readJson(await fetch(`/api/bff/lab-projects/${projectId}/beta-package/revoke`, { method: "POST" })),
    onSuccess: () => refresh(),
  });

  if (beta.isLoading) return <p className="text-sm text-muted">Loading beta materials…</p>;
  if (!beta.data) return <p className="text-sm text-danger">These beta materials are unavailable.</p>;
  const data = beta.data;
  const accepted = data.acceptAs === "owner" ? data.ownerAccepted : data.pmAccepted;
  const protectedFiles = data.files.filter((file) => file.slot === "protected");

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-3xl font-semibold">Beta materials</h1>
        <p className="mt-2 text-sm text-muted">
          {workflowLabel(data.workflowPhase)} · {catalogLabel(data.catalogStatus)}
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          The app will not generate these files. Demo audio cannot be reused here. Arrangements and tracks must be made by people.
        </p>
        <p className="mt-1 text-sm text-muted">
          Owner {data.ownerAccepted ? "accepted" : "has not accepted"} · Project manager {data.pmAccepted ? "accepted" : "has not accepted"}
        </p>
      </div>
      <SlotUpload
        projectId={projectId}
        slot="beta_book"
        songId={null}
        title="Book"
        file={filled(data, "beta_book", null)}
        canUpload={data.canUpload}
        accept="application/pdf,.pdf"
        onSaved={refresh}
      />
      {data.songs.map((song) => (
        <section key={song.id} className="grid gap-4">
          <h2 className="text-xl font-semibold">{song.title}</h2>
          {(["arrangement", "rehearsal_score", "example_track", "beta_backing_track", "arrangement_notation"] as const).map((slot) => (
            <SlotUpload
              key={slot}
              projectId={projectId}
              slot={slot}
              songId={song.id}
              songTitle={song.title}
              title={slotLabels[slot]}
              file={slot === "arrangement_notation" ? undefined : filled(data, slot, song.id)}
              files={slot === "arrangement_notation" ? data.files.filter((item) => item.slot === slot && item.songId === song.id) : undefined}
              canUpload={data.canUpload}
              allowAiDemo={slot === "example_track"}
              accept={slot === "example_track" || slot === "beta_backing_track" ? "audio/*" : slot === "arrangement_notation" ? undefined : "application/pdf,.pdf"}
              onSaved={refresh}
            />
          ))}
        </section>
      ))}
      <section className="grid gap-4">
        <h2 className="text-xl font-semibold">Protected assets</h2>
        {protectedFiles.length ? (
          <ul className="grid gap-1 text-sm text-muted">
            {protectedFiles.map((file) => (
              <li key={file.id}>
                {file.label}
                {file.tags.length ? ` · ${file.tags.join(", ")}` : ""}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">None yet. These do not block acceptance.</p>
        )}
        {data.canUpload ? (
          <SlotUpload projectId={projectId} slot="protected" songId={null} title="Protected asset" canUpload file={undefined} tags onSaved={refresh} />
        ) : null}
      </section>
      {data.acceptAs && data.workflowPhase === "beta_prep" ? (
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
  songTitle,
  title,
  file,
  files,
  canUpload,
  allowAiDemo = false,
  accept,
  tags = false,
  onSaved,
}: {
  projectId: string;
  slot: string;
  songId: string | null;
  songTitle?: string;
  title: string;
  file?: BetaFile;
  files?: BetaFile[];
  canUpload: boolean;
  allowAiDemo?: boolean;
  accept?: string;
  tags?: boolean;
  onSaved: () => Promise<void>;
}) {
  const [label, setLabel] = useState(title);
  const [tagText, setTagText] = useState("");
  const [authorship, setAuthorship] = useState("human");
  const [confirmed, setConfirmed] = useState(false);
  const [chosen, setChosen] = useState<File | null>(null);
  const upload = useMutation({
    mutationFn: async () => {
      if (!chosen) throw new Error("Choose a file");
      const body = new FormData();
      body.set("file", chosen);
      body.set("slot", slot);
      body.set("label", label);
      body.set("authorship", authorship);
      body.set("humanConfirmed", confirmed ? "true" : "false");
      if (songId) body.set("songId", songId);
      if (tags) body.set("tags", tagText);
      return readJson(await fetch(`/api/bff/lab-projects/${projectId}/beta-slots`, { method: "POST", body }));
    },
    onSuccess: () => onSaved(),
  });
  const inputName = songTitle ? `${title} for ${songTitle}` : title;
  return (
    <form
      className="grid gap-3 rounded-lg border border-line p-4"
      onSubmit={(event) => {
        event.preventDefault();
        upload.mutate();
      }}
    >
      <h3 className="font-medium">{title}</h3>
      {files ? (
        <p className="text-sm text-muted">{files.length ? files.map((item) => item.label).join(", ") : "Optional"}</p>
      ) : file ? (
        <p className="text-sm text-muted">Saved {file.label}</p>
      ) : slot === "protected" ? null : (
        <p className="text-sm text-muted">Missing</p>
      )}
      {canUpload ? (
        <>
          <label className="grid gap-1 text-sm">
            Label
            <input className="rounded-md border border-line px-3 py-2" value={label} onChange={(event) => setLabel(event.target.value)} />
          </label>
          {tags ? (
            <label className="grid gap-1 text-sm">
              Tags
              <input className="rounded-md border border-line px-3 py-2" value={tagText} onChange={(event) => setTagText(event.target.value)} />
            </label>
          ) : null}
          <label className="grid gap-1 text-sm">
            {inputName}
            <input className="text-sm" type="file" accept={accept} onChange={(event) => setChosen(event.target.files?.[0] ?? null)} />
          </label>
          {allowAiDemo ? (
            <label className="grid gap-1 text-sm">
              Authorship
              <select className="rounded-md border border-line px-3 py-2" value={authorship} onChange={(event) => setAuthorship(event.target.value)}>
                <option value="human">Human</option>
                <option value="ai_demo">AI demo</option>
              </select>
            </label>
          ) : null}
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
            <span>A person made this file, and AI was not used to create any part of it.</span>
          </label>
          <Button type="submit" size="sm" disabled={upload.isPending || !chosen}>
            Upload {title.toLowerCase()}
          </Button>
          {upload.error ? <p className="text-sm text-danger">{upload.error.message}</p> : null}
        </>
      ) : null}
    </form>
  );
}
