"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { readJson } from "@/lib/api";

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

export function ScheduleBoard({ licenseId }: { licenseId: string }) {
  const client = useQueryClient();
  const [error, setError] = useState("");
  const [feedPath, setFeedPath] = useState("");
  const board = useQuery({
    queryKey: ["schedule", licenseId],
    queryFn: async () => {
      const response = await fetch(`/api/bff/productions/${licenseId}/events`);
      return readJson<Board>(response);
    },
  });

  async function add(form: FormData) {
    setError("");
    const response = await fetch(`/api/bff/productions/${licenseId}/events`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        kind: String(form.get("kind")),
        title: String(form.get("title")),
        startsAt: new Date(String(form.get("startsAt"))).toISOString(),
        endsAt: new Date(String(form.get("endsAt"))).toISOString(),
        location: String(form.get("location") ?? ""),
      }),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      setError(typeof body?.error === "string" ? body.error : "The event could not be saved");
      return;
    }
    await client.invalidateQueries({ queryKey: ["schedule", licenseId] });
  }

  async function rotate() {
    setError("");
    const response = await fetch(`/api/bff/productions/${licenseId}/calendar-token`, { method: "POST" });
    if (!response.ok) {
      setError("The calendar link could not be rotated");
      return;
    }
    const body = (await response.json()) as { path?: string };
    setFeedPath(body.path ?? "");
  }

  if (board.isLoading) return <p>Loading schedule…</p>;
  if (!board.data) return <p>Production was not found.</p>;
  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-8">
      <h1 className="text-3xl font-semibold">Schedule</h1>
      <a href={`/api/bff/productions/${licenseId}/schedule.pdf`}>Download PDF</a>
      {board.data.canEdit ? (
        <form action={add} className="flex flex-col gap-2">
          <label>
            Kind
            <select name="kind" defaultValue="rehearsal">
              {KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {kind}
                </option>
              ))}
            </select>
          </label>
          <label>
            Title
            <input name="title" required />
          </label>
          <label>
            Starts
            <input name="startsAt" type="datetime-local" required defaultValue="2026-05-02T17:00" />
          </label>
          <label>
            Ends
            <input name="endsAt" type="datetime-local" required defaultValue="2026-05-02T19:00" />
          </label>
          <label>
            Location
            <input name="location" />
          </label>
          <button type="submit">Add event</button>
        </form>
      ) : null}
      {board.data.canEdit ? <button type="button" onClick={rotate}>Rotate calendar link</button> : null}
      {feedPath ? <p>Subscribe: {feedPath}</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      <ul>
        {board.data.events.map((event) => (
          <li key={event.id}>
            {event.title} <a href={event.googleUrl}>Add to Google Calendar</a>
          </li>
        ))}
      </ul>
    </main>
  );
}
