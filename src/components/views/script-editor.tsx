"use client";

import { useMutation } from "@tanstack/react-query";
import { useId, useState } from "react";
import { NoteThread } from "@/components/views/note-thread";
import { SceneBlock } from "@/components/script/scene-block";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageContainer, PageHeader } from "@/components/common/page";
import { FormError, FormField } from "@/components/common/form-field";
import { EmptyState, LoadingState, QueryState } from "@/components/common/states";
import { UnsavedDraftProvider, useUnsavedField } from "@/components/common/unsaved-draft";
import { useProjectSongs, useRefreshScript, useWorkingScript, type ProjectSong, type ScriptAct, type WorkingScript } from "@/hooks/use-script";
import { apiFetch } from "@/lib/api";

export function ScriptEditor({ projectId }: { projectId: string }) {
  const script = useWorkingScript(projectId);
  const songs = useProjectSongs(projectId);
  const refresh = useRefreshScript(projectId);
  const [addingAct, setAddingAct] = useState(false);

  return (
    <PageContainer>
      <PageHeader title="Working script" description="Acts, scenes, dialog, and songs. Notes stay with the line they belong to." />
      <QueryState query={script} loading={<LoadingState label="Loading script…" />}>
        {(current) => (
          <UnsavedDraftProvider>
            <SceneIndex script={current} />
            {current.acts.length === 0 ? <EmptyState title="No acts yet." description={current.canWrite ? "Add the first act below." : undefined} /> : null}
            {current.acts.map((act) => (
              <ActBlock key={act.id} projectId={projectId} act={act} script={current} songs={songs.data ?? []} onChange={() => void refresh()} />
            ))}
            {current.canWrite && (current.acts.length === 0 || addingAct) ? (
              <TitleForm
                label="Act title"
                submit="Add act"
                save={(title) => apiFetch(`/api/bff/lab-projects/${projectId}/acts`, { body: { title } })}
                onSaved={() => {
                  setAddingAct(false);
                  void refresh();
                }}
              />
            ) : null}
            {current.canWrite && current.acts.length > 0 && !addingAct ? (
              <Button type="button" variant="outline" className="w-fit" onClick={() => setAddingAct(true)}>
                Add another act
              </Button>
            ) : null}
          </UnsavedDraftProvider>
        )}
      </QueryState>
    </PageContainer>
  );
}

function SceneIndex({ script }: { script: WorkingScript }) {
  const scenes = script.acts.flatMap((act) => act.scenes.map((scene) => ({ act, scene })));
  if (scenes.length === 0) return null;
  return (
    <nav aria-label="Scenes" className="flex flex-col gap-2">
      <ol className="flex flex-col gap-1">
        {scenes.map(({ act, scene }) => (
          <li key={scene.id}>
            <a className="underline underline-offset-4" href={`#scene-${scene.id}`}>
              {act.title}: {scene.title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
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
  act: ScriptAct;
  script: WorkingScript;
  songs: ProjectSong[];
  onChange: () => void;
}) {
  const [addingScene, setAddingScene] = useState(false);
  const showSceneForm = script.canWrite && (act.scenes.length === 0 || addingScene);
  return (
    <section aria-label={act.title} className="flex flex-col gap-4">
      <h2 className="sticky top-0 z-10 bg-background py-2 text-xl font-semibold">{act.title}</h2>
      <NoteThread projectId={projectId} targetType="act" targetId={act.id} label="Act note" />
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
      {showSceneForm ? (
        <TitleForm
          label="Scene title"
          submit="Add scene"
          save={(title) => apiFetch(`/api/bff/lab-projects/${projectId}/acts/${act.id}/scenes`, { body: { title } })}
          onSaved={() => {
            setAddingScene(false);
            onChange();
          }}
        />
      ) : null}
      {script.canWrite && act.scenes.length > 0 && !addingScene ? (
        <Button type="button" variant="outline" className="w-fit" onClick={() => setAddingScene(true)}>
          Add another scene
        </Button>
      ) : null}
    </section>
  );
}

function TitleForm({
  label,
  submit,
  save,
  onSaved,
}: {
  label: string;
  submit: string;
  save: (title: string) => Promise<unknown>;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState("");
  const fieldId = useId();
  useUnsavedField(fieldId, Boolean(title.trim()));
  const add = useMutation({
    mutationFn: () => save(title),
    onSuccess: () => {
      setTitle("");
      onSaved();
    },
  });
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        add.mutate();
      }}
    >
      <FormField label={label}>{(field) => <Input {...field} value={title} onChange={(event) => setTitle(event.target.value)} />}</FormField>
      <FormError error={add.error} />
      <Button type="submit" className="w-fit" disabled={add.isPending || !title.trim()}>
        {submit}
      </Button>
    </form>
  );
}
