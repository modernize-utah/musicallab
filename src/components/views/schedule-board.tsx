"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError, FormField } from "@/components/common/form-field";
import { ConfirmButton } from "@/components/common/confirm-button";
import { NativeSelect } from "@/components/common/native-select";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { humanize } from "@/components/common/status-badge";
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
  const [kind, setKind] = useState<string>("rehearsal");
  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [location, setLocation] = useState("");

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
      await client.invalidateQueries({ queryKey });
      toast.success("Event added");
    },
  });
  const rotate = useMutation({
    mutationFn: () => apiFetch<{ path?: string }>(`/api/bff/productions/${licenseId}/calendar-token`, { method: "POST" }),
  });

  if (board.isPending) return <LoadingState label="Loading schedule…" />;
  if (!board.data) return <ErrorState error={board.error} retry={() => void board.refetch()} />;
  const data = board.data;
  const events = [...data.events].sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  return (
    <PageContainer size="wide">
      <PageHeader
        title="Schedule"
        description="Rehearsals, performances, and everything in between."
        actions={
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
      {rotate.data?.path ? (
        <p className="rounded-md bg-muted px-3 py-2 text-sm break-all">Subscribe: {rotate.data.path}</p>
      ) : null}
      <FormError error={rotate.error} />
      <div className={data.canEdit ? "grid gap-6 lg:grid-cols-[1fr_22rem]" : undefined}>
        <PageSection title="Events">
          {events.length ? (
            <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
              {events.map((event) => (
                <li key={event.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3 text-sm">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-medium">{event.title}</span>
                    <span className="text-muted-foreground">
                      {humanize(event.kind)} · {when.format(new Date(event.startsAt))}–{until.format(new Date(event.endsAt))}
                      {event.location ? ` · ${event.location}` : ""}
                    </span>
                  </div>
                  <a className="text-sm underline underline-offset-4" href={event.googleUrl} target="_blank" rel="noreferrer">
                    Add to Google Calendar
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No events yet" />
          )}
        </PageSection>
        {data.canEdit ? (
          <PageSection title="Add an event">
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
          </PageSection>
        ) : null}
      </div>
    </PageContainer>
  );
}
