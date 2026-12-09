"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { readJson } from "@/lib/api";
import { NoteThread } from "@/components/views/note-thread";
import { SceneRevisions } from "@/components/views/revision-compare";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type Named = { id: string; name: string };
type Line = { id: string; kind: "dialog" | "song"; rendered: string; songId: string | null };
type ProjectSong = { id: string; sceneId: string; title: string; characters: Named[]; ensembles: Named[] };
type Scene = {
  id: string;
  title: string;
  presence: { characterIds: string[]; ensembleIds: string[]; locationIds: string[] };
  lines: Line[];
};
type Act = { id: string; title: string; scenes: Scene[] };
type Script = {
  canWrite: boolean;
  characters: Named[];
  ensembles: Named[];
  locations: Named[];
  acts: Act[];
};

async function send<T = unknown>(path: string, method: string, body?: unknown) {
  return readJson<T>(
    await fetch(path, {
      method,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    }),
  );
}

export function ScriptEditor({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const script = useQuery({
    queryKey: ["script", projectId],
    queryFn: async () => readJson<{ script: Script }>(await fetch(`/api/bff/lab-projects/${projectId}/script`)),
  });
  const songList = useQuery({
    queryKey: ["songs", projectId],
    queryFn: async () => readJson<{ songs: ProjectSong[] }>(await fetch(`/api/bff/lab-projects/${projectId}/songs`)),
  });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["script", projectId] });
    void queryClient.invalidateQueries({ queryKey: ["songs", projectId] });
  };
  const current = script.data?.script;
  const songs = songList.data?.songs ?? [];
  const [actTitle, setActTitle] = useState("");
  const addAct = useMutation({
    mutationFn: () => send(`/api/bff/lab-projects/${projectId}/acts`, "POST", { title: actTitle }),
    onSuccess: () => {
      setActTitle("");
      refresh();
    },
  });

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8">
      <h1 className="text-2xl font-semibold">Working script</h1>
      {script.isPending ? <p className="text-sm text-muted-foreground">Loading script…</p> : null}
      {script.error || addAct.error ? <p role="alert">{(script.error ?? addAct.error)?.message}</p> : null}
      {current && current.acts.length === 0 ? <p className="text-sm">No acts yet.</p> : null}
      {current?.acts.map((act) => (
        <ActBlock key={act.id} projectId={projectId} act={act} script={current} songs={songs} onChange={refresh} />
      ))}
      {current?.canWrite ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            addAct.mutate();
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="act-title">Act title</Label>
            <Input id="act-title" value={actTitle} onChange={(event) => setActTitle(event.target.value)} />
          </div>
          <Button type="submit" disabled={addAct.isPending || !actTitle.trim()}>
            Add act
          </Button>
        </form>
      ) : null}
    </div>
  );
}

function ActBlock({
  projectId,
  act,
  script,
  songs,
  onChange,
}: {
  projectId: string;
  act: Act;
  script: Script;
  songs: ProjectSong[];
  onChange: () => void;
}) {
  const [title, setTitle] = useState("");
  const addScene = useMutation({
    mutationFn: () => send(`/api/bff/lab-projects/${projectId}/acts/${act.id}/scenes`, "POST", { title }),
    onSuccess: () => {
      setTitle("");
      onChange();
    },
  });
  return (
    <section aria-label={act.title} className="flex flex-col gap-4">
      <h2 className="text-xl font-medium">{act.title}</h2>
      <NoteThread projectId={projectId} targetType="act" targetId={act.id} label="Act note" />
      {addScene.error ? <p role="alert">{addScene.error.message}</p> : null}
      {act.scenes.map((scene) => (
        <SceneBlock
          key={scene.id}
          projectId={projectId}
          scene={scene}
          script={script}
          songs={songs.filter((song) => song.sceneId === scene.id)}
          onChange={onChange}
        />
      ))}
      {script.canWrite ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            addScene.mutate();
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor={`scene-title-${act.id}`}>Scene title</Label>
            <Input id={`scene-title-${act.id}`} value={title} onChange={(event) => setTitle(event.target.value)} />
          </div>
          <Button type="submit" disabled={addScene.isPending || !title.trim()}>
            Add scene
          </Button>
        </form>
      ) : null}
    </section>
  );
}

function SceneBlock({
  projectId,
  scene,
  script,
  songs,
  onChange,
}: {
  projectId: string;
  scene: Scene;
  script: Script;
  songs: ProjectSong[];
  onChange: () => void;
}) {
  const [speaker, setSpeaker] = useState("");
  const [line, setLine] = useState("");
  const [lyric, setLyric] = useState("");
  const [songTitle, setSongTitle] = useState("");
  const [songDescription, setSongDescription] = useState("");
  const addSong = useMutation({
    mutationFn: async (singers: { characterIds: string[]; ensembleIds: string[] }) => {
      const created = await send<{ song: { id: string } }>(`/api/bff/lab-projects/${projectId}/songs`, "POST", {
        sceneId: scene.id,
        title: songTitle,
        description: songDescription,
      });
      await send(`/api/bff/lab-projects/${projectId}/songs/${created.song.id}/singers`, "PUT", singers);
    },
    onSuccess: () => {
      setSongTitle("");
      setSongDescription("");
      onChange();
    },
  });
  const addLine = useMutation({
    mutationFn: (input: { kind: "dialog" | "song"; body: string }) =>
      send(`/api/bff/lab-projects/${projectId}/scenes/${scene.id}/contents`, "POST", input),
    onSuccess: () => {
      setLine("");
      setLyric("");
      onChange();
    },
  });
  const savePresence = useMutation({
    mutationFn: (presence: Scene["presence"]) =>
      send(`/api/bff/lab-projects/${projectId}/scenes/${scene.id}/presence`, "PUT", presence),
    onSuccess: onChange,
  });
  const presenceKey = [...scene.presence.characterIds, ...scene.presence.ensembleIds, ...scene.presence.locationIds].join(",");

  return (
    <article className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <h3 className="text-base font-medium">{scene.title}</h3>
      <NoteThread projectId={projectId} targetType="scene" targetId={scene.id} label="Director note" />
      {addLine.error || savePresence.error || addSong.error ? (
        <p role="alert">{(addLine.error ?? savePresence.error ?? addSong.error)?.message}</p>
      ) : null}
      {scene.lines.length > 0 ? (
        <ol className="flex flex-col gap-2">
          {scene.lines.map((item) => (
            <li key={item.id}>
              <p>{item.rendered}</p>
              <NoteThread projectId={projectId} targetType="content" targetId={item.id} label="Line note" />
              {item.kind === "song" && script.canWrite ? (
                <LyricLink projectId={projectId} line={item} songs={songs} onChange={onChange} />
              ) : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm">No lines yet.</p>
      )}
      <SceneRevisions projectId={projectId} sceneId={scene.id} />
      {songs.map((song) => (
        <p key={song.id} className="text-sm">
          {song.title}
          {song.characters.length + song.ensembles.length > 0
            ? ` · ${[...song.characters, ...song.ensembles].map((singer) => singer.name).join(", ")}`
            : ""}
        </p>
      ))}
      {script.canWrite ? (
        <>
          <form
            key={presenceKey}
            className="flex flex-col gap-2"
            aria-label={`Who is in ${scene.title}`}
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              savePresence.mutate({
                characterIds: data.getAll("character").map(String),
                ensembleIds: data.getAll("ensemble").map(String),
                locationIds: data.getAll("location").map(String),
              });
            }}
          >
            <p className="text-sm font-medium">Who is present</p>
            {script.characters.map((character) => (
              <label key={character.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="character" value={character.id} defaultChecked={scene.presence.characterIds.includes(character.id)} />
                {character.name}
              </label>
            ))}
            {script.ensembles.map((ensemble) => (
              <label key={ensemble.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="ensemble" value={ensemble.id} defaultChecked={scene.presence.ensembleIds.includes(ensemble.id)} />
                {ensemble.name}
              </label>
            ))}
            {script.locations.map((location) => (
              <label key={location.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="location" value={location.id} defaultChecked={scene.presence.locationIds.includes(location.id)} />
                {location.name}
              </label>
            ))}
            <Button type="submit" variant="outline" size="sm" disabled={savePresence.isPending}>
              Save who is present
            </Button>
          </form>
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              const body = speaker ? `[[${speaker}]] ${line}`.trim() : line;
              addLine.mutate({ kind: "dialog", body });
            }}
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor={`speaker-${scene.id}`}>Speaker</Label>
              <select
                id={`speaker-${scene.id}`}
                className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
                value={speaker}
                onChange={(event) => setSpeaker(event.target.value)}
              >
                <option value="">No speaker</option>
                {script.characters.map((character) => (
                  <option key={character.id} value={`character:${character.id}`}>
                    {character.name}
                  </option>
                ))}
                {script.ensembles.map((ensemble) => (
                  <option key={ensemble.id} value={`ensemble:${ensemble.id}`}>
                    {ensemble.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`line-${scene.id}`}>Line</Label>
              <Input id={`line-${scene.id}`} value={line} onChange={(event) => setLine(event.target.value)} />
            </div>
            <Button type="submit" disabled={addLine.isPending}>
              Add dialog
            </Button>
          </form>
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              addLine.mutate({ kind: "song", body: lyric });
            }}
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor={`lyric-${scene.id}`}>Lyric</Label>
              <Textarea id={`lyric-${scene.id}`} value={lyric} onChange={(event) => setLyric(event.target.value)} />
            </div>
            <Button type="submit" variant="outline" disabled={addLine.isPending || !lyric.trim()}>
              Add song lyric
            </Button>
          </form>
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              addSong.mutate({
                characterIds: data.getAll("singer-character").map(String),
                ensembleIds: data.getAll("singer-ensemble").map(String),
              });
            }}
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor={`song-title-${scene.id}`}>Song title</Label>
              <Input id={`song-title-${scene.id}`} value={songTitle} onChange={(event) => setSongTitle(event.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`song-description-${scene.id}`}>Song description</Label>
              <Textarea id={`song-description-${scene.id}`} value={songDescription} onChange={(event) => setSongDescription(event.target.value)} />
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-medium">Who sings</legend>
              {script.characters.map((character) => (
                <label key={character.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="singer-character" value={character.id} />
                  {character.name}
                </label>
              ))}
              {script.ensembles.map((ensemble) => (
                <label key={ensemble.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="singer-ensemble" value={ensemble.id} />
                  {ensemble.name}
                </label>
              ))}
            </fieldset>
            <Button type="submit" disabled={addSong.isPending || !songTitle.trim()}>
              Add song
            </Button>
          </form>
        </>
      ) : null}
    </article>
  );
}

function LyricLink({
  projectId,
  line,
  songs,
  onChange,
}: {
  projectId: string;
  line: Line;
  songs: ProjectSong[];
  onChange: () => void;
}) {
  const [songId, setSongId] = useState(line.songId ?? "");
  const link = useMutation({
    mutationFn: () => send(`/api/bff/lab-projects/${projectId}/contents/${line.id}/song`, "POST", { songId: songId || null }),
    onSuccess: onChange,
  });
  return (
    <form
      className="mt-2 flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        link.mutate();
      }}
    >
      <Label htmlFor={`song-for-${line.id}`}>Song for this lyric</Label>
      <select
        id={`song-for-${line.id}`}
        className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
        value={songId}
        onChange={(event) => setSongId(event.target.value)}
      >
        <option value="">No song</option>
        {songs.map((song) => (
          <option key={song.id} value={song.id}>
            {song.title}
          </option>
        ))}
      </select>
      <Button type="submit" variant="outline" size="sm" disabled={link.isPending}>
        Link song
      </Button>
      {link.error ? <p role="alert">{link.error.message}</p> : null}
    </form>
  );
}
