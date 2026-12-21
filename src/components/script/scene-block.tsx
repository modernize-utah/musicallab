"use client";

import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useUnsavedField } from "@/components/common/unsaved-draft";
import { NoteThread } from "@/components/views/note-thread";
import { SceneRevisions } from "@/components/views/revision-compare";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox, CheckboxGroup } from "@/components/common/checkbox";
import { FormError, FormField } from "@/components/common/form-field";
import { NativeSelect } from "@/components/common/native-select";
import type { Presence, ProjectSong, ScriptLine, ScriptScene, WorkingScript } from "@/hooks/use-script";
import { apiFetch } from "@/lib/api";

type SceneProps = {
  projectId: string;
  scene: ScriptScene;
  script: WorkingScript;
  songs: ProjectSong[];
  onChange: () => void;
};

/** One scene of the working script: its lines, songs, notes, and, for writers, the editing forms. */
export function SceneBlock({ projectId, scene, script, songs, onChange }: SceneProps) {
  return (
    <article id={`scene-${scene.id}`} className="flex flex-col gap-4 rounded-xl border border-border p-4">
      <h3 className="text-base font-semibold">{scene.title}</h3>
      <NoteThread projectId={projectId} targetType="scene" targetId={scene.id} label="Director note" />
      {scene.lines.length > 0 ? (
        <ol className="flex flex-col gap-3">
          {scene.lines.map((item) => (
            <li key={item.id} className="flex flex-col gap-2">
              <p>{item.rendered}</p>
              <NoteThread projectId={projectId} targetType="content" targetId={item.id} label="Line note" />
              {item.kind === "song" && script.canWrite ? (
                <LyricLink projectId={projectId} line={item} songs={songs} onChange={onChange} />
              ) : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">No lines yet.</p>
      )}
      <SceneRevisions projectId={projectId} sceneId={scene.id} />
      {songs.map((song) => (
        <p id={`song-${song.id}`} key={song.id} className="text-sm">
          {song.title}
          {song.characters.length + song.ensembles.length > 0
            ? ` · ${[...song.characters, ...song.ensembles].map((singer) => singer.name).join(", ")}`
            : ""}
        </p>
      ))}
      {script.canWrite ? (
        <div className="flex flex-col gap-6 border-t border-border pt-4">
          <PresenceForm
            key={[...scene.presence.characterIds, ...scene.presence.ensembleIds, ...scene.presence.locationIds].join(",")}
            projectId={projectId}
            scene={scene}
            script={script}
            onChange={onChange}
          />
          <DialogForm projectId={projectId} scene={scene} script={script} onChange={onChange} />
          <LyricForm projectId={projectId} scene={scene} onChange={onChange} />
          <SongForm projectId={projectId} scene={scene} script={script} onChange={onChange} />
        </div>
      ) : null}
    </article>
  );
}

type FormProps = Omit<SceneProps, "songs">;

function useAddLine(projectId: string, sceneId: string, onSaved: () => void) {
  return useMutation({
    mutationFn: (input: { kind: "dialog" | "song"; body: string }) =>
      apiFetch(`/api/bff/lab-projects/${projectId}/scenes/${sceneId}/contents`, { body: input }),
    onSuccess: onSaved,
  });
}

function PresenceForm({ projectId, scene, script, onChange }: FormProps) {
  const [dirty, setDirty] = useState(false);
  useUnsavedField(`presence-${scene.id}`, dirty);
  const save = useMutation({
    mutationFn: (presence: Presence) =>
      apiFetch(`/api/bff/lab-projects/${projectId}/scenes/${scene.id}/presence`, { method: "PUT", body: presence }),
    onSuccess: () => {
      setDirty(false);
      onChange();
    },
  });
  return (
    <form
      className="flex flex-col gap-3"
      aria-label={`Who is in ${scene.title}`}
      onChange={() => setDirty(true)}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        save.mutate({
          characterIds: data.getAll("character").map(String),
          ensembleIds: data.getAll("ensemble").map(String),
          locationIds: data.getAll("location").map(String),
        });
      }}
    >
      <CheckboxGroup legend="Who is present">
        {script.characters.map((character) => (
          <Checkbox key={character.id} label={character.name} name="character" value={character.id} defaultChecked={scene.presence.characterIds.includes(character.id)} />
        ))}
        {script.ensembles.map((ensemble) => (
          <Checkbox key={ensemble.id} label={ensemble.name} name="ensemble" value={ensemble.id} defaultChecked={scene.presence.ensembleIds.includes(ensemble.id)} />
        ))}
        {script.locations.map((location) => (
          <Checkbox key={location.id} label={location.name} name="location" value={location.id} defaultChecked={scene.presence.locationIds.includes(location.id)} />
        ))}
      </CheckboxGroup>
      <FormError error={save.error} />
      <Button type="submit" variant="outline" size="sm" className="w-fit" disabled={save.isPending}>
        Save who is present
      </Button>
    </form>
  );
}

function DialogForm({ projectId, scene, script, onChange }: FormProps) {
  const [speaker, setSpeaker] = useState("");
  const [line, setLine] = useState("");
  useUnsavedField(`dialog-${scene.id}`, Boolean(speaker || line.trim()));
  const add = useAddLine(projectId, scene.id, () => {
    setLine("");
    onChange();
  });
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        add.mutate({ kind: "dialog", body: speaker ? `[[${speaker}]] ${line}`.trim() : line });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
        <FormField label="Speaker">
          {(field) => (
            <NativeSelect {...field} value={speaker} onChange={(event) => setSpeaker(event.target.value)}>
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
            </NativeSelect>
          )}
        </FormField>
        <FormField label="Line">{(field) => <Input {...field} value={line} onChange={(event) => setLine(event.target.value)} />}</FormField>
      </div>
      <FormError error={add.error} />
      <Button type="submit" className="w-fit" disabled={add.isPending}>
        Add dialog
      </Button>
    </form>
  );
}

function LyricForm({ projectId, scene, onChange }: Omit<FormProps, "script">) {
  const [lyric, setLyric] = useState("");
  useUnsavedField(`lyric-${scene.id}`, Boolean(lyric.trim()));
  const add = useAddLine(projectId, scene.id, () => {
    setLyric("");
    onChange();
  });
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        add.mutate({ kind: "song", body: lyric });
      }}
    >
      <FormField label="Lyric">{(field) => <Textarea {...field} value={lyric} onChange={(event) => setLyric(event.target.value)} />}</FormField>
      <FormError error={add.error} />
      <Button type="submit" variant="outline" className="w-fit" disabled={add.isPending || !lyric.trim()}>
        Add song lyric
      </Button>
    </form>
  );
}

function SongForm({ projectId, scene, script, onChange }: FormProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  useUnsavedField(`song-${scene.id}`, Boolean(title.trim() || description.trim()));
  const createdSongId = useRef<string | null>(null);
  const add = useMutation({
    mutationFn: async (singers: { characterIds: string[]; ensembleIds: string[] }) => {
      const songId =
        createdSongId.current ??
        (
          await apiFetch<{ song: { id: string } }>(`/api/bff/lab-projects/${projectId}/songs`, {
            body: { sceneId: scene.id, title, description },
          })
        ).song.id;
      createdSongId.current = songId;
      try {
        await apiFetch(`/api/bff/lab-projects/${projectId}/songs/${songId}/singers`, { method: "PUT", body: singers });
      } catch (error) {
        const detail = error instanceof Error ? error.message : "The singers did not save.";
        throw new Error(`${title} was created, but the singers did not save. ${detail}. Retry assigns singers without creating another song.`);
      }
    },
    onSuccess: () => {
      createdSongId.current = null;
      setTitle("");
      setDescription("");
      onChange();
    },
  });
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        add.mutate({
          characterIds: data.getAll("singer-character").map(String),
          ensembleIds: data.getAll("singer-ensemble").map(String),
        });
      }}
    >
      <FormField label="Song title">{(field) => <Input {...field} value={title} onChange={(event) => setTitle(event.target.value)} />}</FormField>
      <FormField label="Song description">
        {(field) => <Textarea {...field} value={description} onChange={(event) => setDescription(event.target.value)} />}
      </FormField>
      <CheckboxGroup legend="Who sings">
        {script.characters.map((character) => (
          <Checkbox key={character.id} label={character.name} name="singer-character" value={character.id} />
        ))}
        {script.ensembles.map((ensemble) => (
          <Checkbox key={ensemble.id} label={ensemble.name} name="singer-ensemble" value={ensemble.id} />
        ))}
      </CheckboxGroup>
      <FormError error={add.error} />
      <Button type="submit" className="w-fit" disabled={add.isPending || !title.trim()}>
        Add song
      </Button>
    </form>
  );
}

function LyricLink({ projectId, line, songs, onChange }: { projectId: string; line: ScriptLine; songs: ProjectSong[]; onChange: () => void }) {
  const [songId, setSongId] = useState(line.songId ?? "");
  useUnsavedField(`lyric-link-${line.id}`, songId !== (line.songId ?? ""));
  const link = useMutation({
    mutationFn: () => apiFetch(`/api/bff/lab-projects/${projectId}/contents/${line.id}/song`, { body: { songId: songId || null } }),
    onSuccess: onChange,
  });
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        link.mutate();
      }}
    >
      <FormField label="Song for this lyric">
        {(field) => (
          <NativeSelect {...field} value={songId} onChange={(event) => setSongId(event.target.value)}>
            <option value="">No song</option>
            {songs.map((song) => (
              <option key={song.id} value={song.id}>
                {song.title}
              </option>
            ))}
          </NativeSelect>
        )}
      </FormField>
      <Button type="submit" variant="outline" size="sm" disabled={link.isPending}>
        Link song
      </Button>
      <FormError error={link.error} className="basis-full" />
    </form>
  );
}
