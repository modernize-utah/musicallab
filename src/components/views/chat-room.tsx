"use client";

import { FormEvent, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { readJson } from "@/lib/api";

type Channel = { id: string; name: string; kind: string };
type Message = { id: string; body: string; authorUserId: string };

export function ChatRoom({ licenseId }: { licenseId: string }) {
  const client = useQueryClient();
  const [userId, setUserId] = useState("");
  const [body, setBody] = useState("");
  const [openId, setOpenId] = useState("");
  const [error, setError] = useState("");
  const channels = useQuery({
    queryKey: ["channels", licenseId],
    queryFn: async () => readJson<{ channels: Channel[] }>(await fetch(`/api/bff/productions/${licenseId}/channels`)).then((payload) => payload.channels),
  });
  const messages = useQuery({
    queryKey: ["messages", openId],
    enabled: Boolean(openId),
    queryFn: async () => readJson<{ messages: Message[] }>(await fetch(`/api/bff/channels/${openId}/messages`)).then((payload) => payload.messages),
  });

  async function optIn() {
    await fetch("/api/bff/me/chat-opt-in", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ enabled: true }) });
  }

  async function openDm(event: FormEvent) {
    event.preventDefault();
    setError("");
    const response = await fetch(`/api/bff/productions/${licenseId}/channels`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "dm", memberIds: [userId] }),
    });
    if (!response.ok) {
      setError("That chat could not be opened");
      return;
    }
    const payload = await readJson<{ channel: Channel }>(response);
    setOpenId(payload.channel.id);
    await client.invalidateQueries({ queryKey: ["channels", licenseId] });
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    const response = await fetch(`/api/bff/channels/${openId}/messages`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body }),
    });
    if (!response.ok) {
      setError("The message could not be sent");
      return;
    }
    setBody("");
    await client.invalidateQueries({ queryKey: ["messages", openId] });
  }

  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-8">
      <h1 className="text-3xl font-semibold">Chat</h1>
      <p>Chat is opt-in. Turn it on before you write.</p>
      <button type="button" onClick={optIn}>Turn chat on</button>
      <form onSubmit={openDm} className="flex flex-col gap-2">
        <label>
          Person
          <input value={userId} onChange={(event) => setUserId(event.target.value)} />
        </label>
        <button type="submit">Open direct message</button>
      </form>
      <ul>
        {(channels.data ?? []).map((channel) => (
          <li key={channel.id}>
            <button type="button" onClick={() => setOpenId(channel.id)}>{channel.name || "Direct message"}</button>
          </li>
        ))}
      </ul>
      {openId ? (
        <form onSubmit={send} className="flex flex-col gap-2">
          <ul>
            {(messages.data ?? []).map((message) => (
              <li key={message.id}>{message.body}</li>
            ))}
          </ul>
          <label>
            Message
            <input value={body} onChange={(event) => setBody(event.target.value)} />
          </label>
          <button type="submit">Send message</button>
        </form>
      ) : null}
      {error ? <p role="alert">{error}</p> : null}
    </main>
  );
}
