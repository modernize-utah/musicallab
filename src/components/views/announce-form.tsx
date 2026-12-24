"use client";

import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { ConfirmButton } from "@/components/common/confirm-button";
import { NativeSelect } from "@/components/common/native-select";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { FormReveal } from "@/components/common/form-reveal";
import { UnsavedDraftNotice } from "@/components/common/unsaved-draft";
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
  const [position, setPosition] = useState("");
  const [narrow, setNarrow] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const previewCount = useRef<number | null>(null);
  const [castId, setCastId] = useState("");
  const [characterId, setCharacterId] = useState("");
  const [sceneId, setSceneId] = useState("");
  const [songId, setSongId] = useState("");
  const [guardianOf, setGuardianOf] = useState("");
  const [minutes, setMinutes] = useState("60");
  const [remindersOpen, setRemindersOpen] = useState(false);

  const audience = {
    ...(position ? { positions: [position] } : {}),
    ...(castId ? { castId } : {}),
    ...(characterId ? { characterId } : {}),
    ...(sceneId ? { sceneId } : {}),
    ...(songId ? { songId } : {}),
    ...(guardianOf ? { relationship: { kind: "guardians_of", userId: guardianOf } } : {}),
  };
  const signature = JSON.stringify({ body, audience });
  const announce = useMutation({
    mutationFn: (preview: boolean) =>
      apiFetch<{ count?: number; announcementId?: string; skipped?: string[] }>(`/api/bff/productions/${licenseId}/announcements`, {
        body: { body, audience, preview },
      }),
    onSuccess: (payload, preview) => {
      if (preview) {
        previewCount.current = payload.count ?? 0;
        setFresh(signature);
        setResult(null);
        return;
      }
      const skipped = payload.skipped?.length ?? 0;
      const delivered = Math.max(0, (previewCount.current ?? 0) - skipped);
      setResult(`Delivered to ${delivered}. Skipped ${skipped}.`);
      setFresh(null);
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
  const previewCurrent = fresh === signature && typeof count === "number";
  const draftDirty = Boolean(
    body.trim() ||
      position ||
      castId ||
      characterId ||
      sceneId ||
      songId ||
      guardianOf ||
      minutes !== "60",
  );

  return (
    <PageContainer>
      <PageHeader title="Announcements" description="In-app notices stay on. Email and SMS follow the profile switches." />
      <UnsavedDraftNotice dirty={draftDirty} />
      <PageSection title="New announcement" description="Narrow the audience with any of the filters. Preview to see how many people it reaches.">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => event.preventDefault()}
        >
          <FormField label="Position" description="Leave this unset unless the announcement is for one position.">
            {(field) => (
              <NativeSelect {...field} value={position} onChange={(event) => setPosition(event.target.value)}>
                <option value="">Anyone</option>
                {POSITIONS.map((item) => (
                  <option key={item} value={item}>
                    {humanize(item)}
                  </option>
                ))}
              </NativeSelect>
            )}
          </FormField>
          <div>
            <Button type="button" variant="outline" aria-expanded={narrow} onClick={() => setNarrow((value) => !value)}>
              Narrow audience
            </Button>
            {narrow ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Picker label="Cast" value={castId} onChange={setCastId} options={casts} />
                <Picker label="Character" value={characterId} onChange={setCharacterId} options={characters} />
                <Picker label="Scene" value={sceneId} onChange={setSceneId} options={scenes} />
                <Picker label="Song" value={songId} onChange={setSongId} options={songs} />
                <Picker label="Guardians of" value={guardianOf} onChange={setGuardianOf} options={youths} description="Send to this person's guardians." />
              </div>
            ) : null}
          </div>
          <FormField label="Message">
            {(field) => <Textarea {...field} required rows={4} value={body} onChange={(event) => setBody(event.target.value)} />}
          </FormField>
          <FormError error={announce.error} />
          <FormStatus message={previewCurrent ? `Resolved recipients ${count}` : fresh && fresh !== signature ? "Preview is out of date. Preview again before sending." : null} />
          <FormStatus message={result} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={announce.isPending || !body.trim()} onClick={() => announce.mutate(true)}>
              Preview audience
            </Button>
            <ConfirmButton
              title="Send this announcement?"
              description={previewCurrent ? `It goes to ${count} ${count === 1 ? "person" : "people"} and cannot be recalled.` : "Preview the audience before sending."}
              confirmLabel="Send"
              disabled={announce.isPending || !previewCurrent || count === 0}
              onConfirm={() => announce.mutate(false)}
            >
              Send announcement
            </ConfirmButton>
          </div>
        </form>
      </PageSection>
      <PageSection title="Event reminders">
        <FormReveal label="Event reminders" open={remindersOpen} onOpen={() => setRemindersOpen(true)}>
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
        </FormReveal>
      </PageSection>
    </PageContainer>
  );
}
