"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { readJson } from "@/lib/api";
import { Button } from "@/components/ui/button";

type Message = { id: string; body: string; readAt: string | null; createdAt: string };

export function InboxView() {
  const queryClient = useQueryClient();
  const inbox = useQuery({
    queryKey: ["inbox"],
    queryFn: async () => readJson<{ messages: Message[] }>(await fetch("/api/bff/inbox")),
  });
  const read = useMutation({
    mutationFn: async (recipientId: string) =>
      readJson(await fetch("/api/bff/inbox", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ recipientId }),
      })),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ["inbox"] }),
  });
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">Inbox</h1>
      {inbox.data?.messages.length === 0 ? <p className="text-sm text-muted-foreground">No messages yet.</p> : null}
      <ul className="flex flex-col gap-2">
        {inbox.data?.messages.map((message) => (
          <li key={message.id} className="rounded-lg border border-border p-3 text-sm">
            <p>{message.body}</p>
            {message.readAt ? <p className="text-muted-foreground">Read</p> : (
              <Button type="button" variant="outline" onClick={() => read.mutate(message.id)}>Mark read</Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
