"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError, FormField } from "@/components/common/form-field";
import { ConfirmButton } from "@/components/common/confirm-button";
import { NativeSelect } from "@/components/common/native-select";
import { PageActions, PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { humanize } from "@/components/common/status-badge";
import { UnsavedDraftProvider, useUnsavedField } from "@/components/common/unsaved-draft";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

const KINDS = [
  "audition",
  "parent_meeting",
  "rehearsal",
  "technical_rehearsal",
  "set_building",
  "costume_fitting",
  "opening",
  "performance",
  "closing",
  "strike",
  "cast_party",
  "other",
] as const;

type EventRow = {
  id: string;
  title: string;
  kind: string;
  startsAt: string;
  endsAt: string;
  location: string;
  googleUrl: string;
};

type Board = { canEdit: boolean; events: EventRow[] };

const when = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const until = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

/** Two hours after a `datetime-local` value, in the same format. */
function EventRowView({
  licenseId,
  event,
  canEdit,
  onChanged,
}: {
  licenseId: string;
  event: EventRow;
  canEdit: boolean;
  onChanged: () => Promise<unknown>;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(event.title);
  const [kind, setKind] = useState(event.kind);
  const [startsAt, setStartsAt] = useState(localValue(event.startsAt));
  const [endsAt, setEndsAt] = useState(localValue(event.endsAt));
  const [location, setLocation] = useState(event.location);
  useUnsavedField(
    `event-${event.id}`,
    editing &&
      (title !== event.title ||
        kind !== event.kind ||
        startsAt !== localValue(event.startsAt) ||
        endsAt !== localValue(event.endsAt) ||
        location !== event.location),
  );
  const save = useMutation({
    mutationFn: () =>
      apiFetch(`/api/bff/productions/${licenseId}/events/${event.id}`, {
        method: "PATCH",
        body: { kind, title, startsAt: new Date(startsAt).toISOString(), endsAt: new Date(endsAt).toISOString(), location },
      }),
    onSuccess: async () => {
      setEditing(false);
      await onChanged();
    },
  });
  const remove = useMutation({
    mutationFn: () => apiFetch(`/api/bff/productions/${licenseId}/events/${event.id}`, { method: "DELETE" }),
    onSuccess: onChanged,
  });
  return (
    <li className="flex flex-col gap-3 px-4 py-3 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="font-medium">{event.title}</span>
          <span className="text-muted-foreground">
            {humanize(event.kind)} · {when.format(new Date(event.startsAt))}–{until.format(new Date(event.endsAt))}
            {event.location ? ` · ${event.location}` : ""}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <a className="text-sm underline underline-offset-4" href={event.googleUrl} target="_blank" rel="noreferrer">
            Add to Google Calendar
          </a>
          {canEdit ? (
            <>
              <Button type="button" variant="outline" size="sm" onClick={() => setEditing((value) => !value)}>
                Edit {event.title}
              </Button>
              <ConfirmButton
                variant="outline"
                size="sm"
                destructive
                title={`Delete ${event.title}?`}
                description={`${event.title} is removed from the schedule. People who already added it to their own calendar keep that copy.`}
                confirmLabel={`Delete ${event.title}`}
                disabled={remove.isPending}
                onConfirm={() => remove.mutate()}
              >
                Delete {event.title}
              </ConfirmButton>
            </>
          ) : null}
        </div>
      </div>
      {editing ? (
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(submit) => {
            submit.preventDefault();
            save.mutate();
          }}
        >
          <FormField label={`Title for ${event.title}`}>
            {(field) => <Input {...field} required value={title} onChange={(change) => setTitle(change.target.value)} />}
          </FormField>
          <FormField label={`Kind for ${event.title}`}>
            {(field) => (
              <NativeSelect {...field} value={kind} onChange={(change) => setKind(change.target.value)}>
                {KINDS.map((item) => (
                  <option key={item} value={item}>
                    {humanize(item)}
                  </option>
                ))}
              </NativeSelect>
            )}
          </FormField>
          <FormField label={`Starts for ${event.title}`}>
            {(field) => <Input {...field} type="datetime-local" required value={startsAt} onChange={(change) => setStartsAt(change.target.value)} />}
          </FormField>
          <FormField label={`Ends for ${event.title}`}>
            {(field) => <Input {...field} type="datetime-local" required value={endsAt} onChange={(change) => setEndsAt(change.target.value)} />}
          </FormField>
          <FormField label={`Location for ${event.title}`}>
            {(field) => <Input {...field} value={location} onChange={(change) => setLocation(change.target.value)} />}
          </FormField>
          <FormError error={save.error ?? remove.error} />
          <Button type="submit" className="w-fit" disabled={save.isPending}>
            Save {event.title}
          </Button>
        </form>
      ) : null}
    </li>
  );
}

function localValue(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function twoHoursAfter(value: string) {
  const start = new Date(value);
  if (Number.isNaN(start.getTime())) return "";
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}T${pad(end.getHours())}:${pad(end.getMinutes())}`;
}

export function ScheduleBoard({ licenseId }: { licenseId: string }) {
  const client = useQueryClient();
  const queryKey = queryKeys.productions.schedule(licenseId);
  const board = useQuery({
    queryKey,
    queryFn: () => apiFetch<Board>(`/api/bff/productions/${licenseId}/events`),
  });
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<string>("rehearsal");
  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [location, setLocation] = useState("");
  // Times carry over to the next event, so only a change from the last added event is a draft.
  const [carried, setCarried] = useState({ kind: "rehearsal", startsAt: "", endsAt: "" });

  const add = useMutation({
    mutationFn: () =>
      apiFetch(`/api/bff/productions/${licenseId}/events`, {
        body: {
          kind,
          title,
          startsAt: new Date(startsAt).toISOString(),
          endsAt: new Date(endsAt).toISOString(),
          location,
        },
      }),
    onSuccess: async () => {
      setTitle("");
      setLocation("");
      setCarried({ kind, startsAt, endsAt });
      await client.invalidateQueries({ queryKey });
      toast.success("Event added");
    },
  });
  const rotate = useMutation({
    mutationFn: () => apiFetch<{ path?: string }>(`/api/bff/productions/${licenseId}/calendar-token`, { method: "POST" }),
  });

  const addDirty =
    adding && Boolean(title.trim() || location.trim() || startsAt !== carried.startsAt || endsAt !== carried.endsAt || kind !== carried.kind);

  if (board.isPending) return <LoadingState label="Loading schedule…" />;
  if (!board.data) return <ErrorState error={board.error} retry={() => void board.refetch()} />;
  const data = board.data;
  const events = [...data.events].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const groups = new Map<string, EventRow[]>();
  for (const event of events) {
    const day = new Date(event.startsAt).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    groups.set(day, [...(groups.get(day) ?? []), event]);
  }

  return (
    <PageContainer size="wide">
      <PageHeader
        title="Schedule"
        description="Rehearsals, performances, and everything in between."
        actions={
          <PageActions
            secondary={
              <>
                <Button variant="outline" asChild>
                  <a href={`/api/bff/productions/${licenseId}/schedule.pdf`}>Download PDF</a>
                </Button>
                {data.canEdit ? (
                  <ConfirmButton
                    variant="outline"
                    title="Rotate the calendar link?"
                    description="Everyone subscribed with the current link stops getting updates until they subscribe again."
                    confirmLabel="Rotate"
                    disabled={rotate.isPending}
                    onConfirm={() => rotate.mutate()}
                  >
                    Rotate calendar link
                  </ConfirmButton>
                ) : null}
              </>
            }
          />
        }
      />
      <UnsavedDraftProvider>
      <AddDraft dirty={addDirty} />
      {rotate.data?.path ? (
        <p className="rounded-md bg-muted px-3 py-2 text-sm break-all">Subscribe: {rotate.data.path}</p>
      ) : data.canEdit ? null : (
        <p className="text-sm">No member calendar feed is listed here. An editor can rotate a link and share it.</p>
      )}
      <FormError error={rotate.error} />
      <div className={data.canEdit ? "grid gap-6 lg:grid-cols-[1fr_22rem]" : undefined}>
        <PageSection title="Events">
          {events.length ? (
            <div className="flex flex-col gap-4">
              {[...groups.entries()].map(([day, rows]) => (
                <section key={day} aria-label={day} className="flex flex-col gap-2">
                  <h3 className="text-sm font-medium">{day}</h3>
                  <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
                    {rows.map((event) => (
                      <EventRowView key={event.id} licenseId={licenseId} event={event} canEdit={data.canEdit} onChanged={() => client.invalidateQueries({ queryKey })} />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <EmptyState title="No events yet" />
          )}
        </PageSection>
        {data.canEdit ? (
          <PageSection title="Add an event">
            {adding ? null : (
              <Button type="button" variant="outline" className="w-fit" onClick={() => setAdding(true)}>
                Add an event
              </Button>
            )}
            {adding ? (
            <form
              className="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                add.mutate();
              }}
            >
              <FormField label="Kind">
                {(field) => (
                  <NativeSelect {...field} value={kind} onChange={(event) => setKind(event.target.value)}>
                    {KINDS.map((item) => (
                      <option key={item} value={item}>
                        {humanize(item)}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </FormField>
              <FormField label="Title">
                {(field) => <Input {...field} required value={title} onChange={(event) => setTitle(event.target.value)} />}
              </FormField>
              <FormField label="Starts">
                {(field) => (
                  <Input
                    {...field}
                    type="datetime-local"
                    required
                    value={startsAt}
                    onChange={(event) => {
                      setStartsAt(event.target.value);
                      if (!endsAt) setEndsAt(twoHoursAfter(event.target.value));
                    }}
                  />
                )}
              </FormField>
              <FormField label="Ends">
                {(field) => (
                  <Input {...field} type="datetime-local" required min={startsAt || undefined} value={endsAt} onChange={(event) => setEndsAt(event.target.value)} />
                )}
              </FormField>
              <FormField label="Location">
                {(field) => <Input {...field} value={location} onChange={(event) => setLocation(event.target.value)} />}
              </FormField>
              <FormError error={add.error} />
              <Button type="submit" className="w-fit" disabled={add.isPending}>
                Add event
              </Button>
            </form>
            ) : null}
          </PageSection>
        ) : null}
      </div>
      </UnsavedDraftProvider>
    </PageContainer>
  );
}

function AddDraft({ dirty }: { dirty: boolean }) {
  useUnsavedField("add-event", dirty);
  return null;
}
