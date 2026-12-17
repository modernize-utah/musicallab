"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { ConfirmButton } from "@/components/common/confirm-button";
import { NativeSelect } from "@/components/common/native-select";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { humanize } from "@/components/common/status-badge";
import { useCastBoard, useProductionScript } from "@/hooks/use-production";
import { personLabel, useProductionPeople } from "@/hooks/use-production-people";
import { apiFetch } from "@/lib/api";

const POSITIONS = ["staff", "cast", "volunteer", "parent", "crew"] as const;

function Picker({
  label,
  value,
  onChange,
  options,
  description,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  description?: string;
}) {
  return (
    <FormField label={label} description={description}>
      {(field) => (
        <NativeSelect {...field} value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">Anyone</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </NativeSelect>
      )}
    </FormField>
  );
}

export function AnnounceForm({ licenseId }: { licenseId: string }) {
  const script = useProductionScript(licenseId);
  const board = useCastBoard(licenseId);
  const { people } = useProductionPeople(licenseId);
  const [body, setBody] = useState("");
  const [position, setPosition] = useState("crew");
  const [castId, setCastId] = useState("");
  const [characterId, setCharacterId] = useState("");
  const [sceneId, setSceneId] = useState("");
  const [songId, setSongId] = useState("");
  const [guardianOf, setGuardianOf] = useState("");
  const [minutes, setMinutes] = useState("60");

  const announce = useMutation({
    mutationFn: (preview: boolean) =>
      apiFetch<{ count?: number; announcementId?: string }>(`/api/bff/productions/${licenseId}/announcements`, {
        body: {
          body,
          audience: {
            positions: [position],
            ...(castId ? { castId } : {}),
            ...(characterId ? { characterId } : {}),
            ...(sceneId ? { sceneId } : {}),
            ...(songId ? { songId } : {}),
            ...(guardianOf ? { relationship: { kind: "guardians_of", userId: guardianOf } } : {}),
          },
          preview,
        },
      }),
    onSuccess: (payload) => {
      if (payload.announcementId) toast.success("Announcement sent");
    },
  });
  const reminder = useMutation({
    mutationFn: () => apiFetch(`/api/bff/productions/${licenseId}/reminder`, { method: "PUT", body: { remindMinutes: Number(minutes) } }),
    onSuccess: () => toast.success("Reminder saved"),
  });

  const scenes = (script.data?.acts ?? []).flatMap((act) => act.scenes.map((scene) => ({ value: scene.id, label: `${act.title} · ${scene.title}` })));
  const songs = (script.data?.songs ?? []).map((song) => ({ value: song.id, label: song.title }));
  const casts = (board.data?.casts ?? []).map((cast) => ({ value: cast.id, label: cast.name }));
  const characters = (board.data?.characters ?? []).map((character) => ({ value: character.id, label: character.name }));
  const youths = people.map((person) => ({ value: person.userId, label: personLabel(person) }));
  const count = announce.data?.count;

  return (
    <PageContainer>
      <PageHeader title="Announcements" description="In-app notices stay on. Email and SMS follow the profile switches." />
      <PageSection title="New announcement" description="Narrow the audience with any of the filters. Preview to see how many people it reaches.">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => event.preventDefault()}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Position">
              {(field) => (
                <NativeSelect {...field} value={position} onChange={(event) => setPosition(event.target.value)}>
                  {POSITIONS.map((item) => (
                    <option key={item} value={item}>
                      {humanize(item)}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </FormField>
            <Picker label="Cast" value={castId} onChange={setCastId} options={casts} />
            <Picker label="Character" value={characterId} onChange={setCharacterId} options={characters} />
            <Picker label="Scene" value={sceneId} onChange={setSceneId} options={scenes} />
            <Picker label="Song" value={songId} onChange={setSongId} options={songs} />
            <Picker label="Guardians of" value={guardianOf} onChange={setGuardianOf} options={youths} description="Send to this person's guardians." />
          </div>
          <FormField label="Message">
            {(field) => <Textarea {...field} required rows={4} value={body} onChange={(event) => setBody(event.target.value)} />}
          </FormField>
          <FormError error={announce.error} />
          <FormStatus message={typeof count === "number" ? `Resolved recipients ${count}` : null} />
          <FormStatus message={announce.data?.announcementId ? "Announcement sent." : null} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={announce.isPending || !body.trim()} onClick={() => announce.mutate(true)}>
              Preview audience
            </Button>
            <ConfirmButton
              title="Send this announcement?"
              description={
                typeof count === "number"
                  ? `It goes to ${count} ${count === 1 ? "person" : "people"} and cannot be recalled.`
                  : "It goes to everyone who matches the filters and cannot be recalled."
              }
              confirmLabel="Send"
              disabled={announce.isPending || !body.trim()}
              onConfirm={() => announce.mutate(false)}
            >
              Send announcement
            </ConfirmButton>
          </div>
        </form>
      </PageSection>
      <PageSection title="Event reminders">
        <form
          className="flex max-w-md items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            reminder.mutate();
          }}
        >
          <FormField label="Minutes before each event" className="flex-1">
            {(field) => (
              <Input {...field} type="number" min={0} step={5} required value={minutes} onChange={(event) => setMinutes(event.target.value)} />
            )}
          </FormField>
          <Button type="submit" variant="outline" disabled={reminder.isPending}>
            Save reminder
          </Button>
        </form>
        <FormError error={reminder.error} />
      </PageSection>
    </PageContainer>
  );
}
