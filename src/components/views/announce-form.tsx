"use client";

import { FormEvent, useState } from "react";
import { readJson } from "@/lib/api";

export function AnnounceForm({ licenseId }: { licenseId: string }) {
  const [body, setBody] = useState("");
  const [position, setPosition] = useState("crew");
  const [count, setCount] = useState<number | null>(null);
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");
  const [minutes, setMinutes] = useState("60");

  async function submit(previewOnly: boolean) {
    setError("");
    const response = await fetch(`/api/bff/productions/${licenseId}/announcements`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body, audience: { positions: [position] }, preview: previewOnly }),
    });
    if (!response.ok) {
      setError("The announcement could not be sent");
      return;
    }
    const payload = await readJson<{ count?: number; announcementId?: string }>(response);
    if (typeof payload.count === "number") setCount(payload.count);
    if (payload.announcementId) setSent("Announcement sent.");
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void submit(false);
  }

  async function saveReminder(event: FormEvent) {
    event.preventDefault();
    const response = await fetch(`/api/bff/productions/${licenseId}/reminder`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ remindMinutes: Number(minutes) }),
    });
    if (!response.ok) setError("The reminder could not be saved");
    else setSent("Reminder saved.");
  }

  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-8">
      <h1 className="text-3xl font-semibold">Announcements</h1>
      <p>In-app notices stay on. Email and SMS follow the profile switches.</p>
      <form onSubmit={onSubmit} className="flex flex-col gap-2">
        <label>
          Position
          <select name="position" value={position} onChange={(event) => setPosition(event.target.value)}>
            {["staff", "cast", "volunteer", "parent", "crew"].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label>
          Message
          <textarea value={body} onChange={(event) => setBody(event.target.value)} required />
        </label>
        <button type="button" onClick={() => submit(true)}>Preview audience</button>
        <button type="submit">Send announcement</button>
      </form>
      {count !== null ? <p>Resolved recipients {count}</p> : null}
      {sent ? <p>{sent}</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      <form onSubmit={saveReminder} className="flex flex-col gap-2">
        <label>
          Remind me this many minutes before an event
          <input value={minutes} onChange={(event) => setMinutes(event.target.value)} />
        </label>
        <button type="submit">Save reminder</button>
      </form>
    </main>
  );
}
