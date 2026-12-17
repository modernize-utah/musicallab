"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox, CheckboxGroup } from "@/components/common/checkbox";
import { FormError, FormField } from "@/components/common/form-field";
import { NativeSelect } from "@/components/common/native-select";
import { PageContainer, PageHeader, PageSection } from "@/components/common/page";
import { EmptyState } from "@/components/common/states";
import { personLabel, useProductionPeople } from "@/hooks/use-production-people";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";

type Channel = { id: string; name: string; kind: string };
type Message = { id: string; body: string; authorUserId: string };

export function ChatRoom({ licenseId, withUser = "" }: { licenseId: string; withUser?: string }) {
  const client = useQueryClient();
  const { people, nameOf } = useProductionPeople(licenseId);
  const [userId, setUserId] = useState(withUser);
  const [groupName, setGroupName] = useState("");
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [body, setBody] = useState("");
  const [openId, setOpenId] = useState("");

  const preference = useQuery({
    queryKey: queryKeys.chatOptIn,
    queryFn: () => apiFetch<{ enabled: boolean }>("/api/bff/me/chat-opt-in"),
  });
  const channels = useQuery({
    queryKey: queryKeys.productions.channels(licenseId),
    queryFn: async () => (await apiFetch<{ channels: Channel[] }>(`/api/bff/productions/${licenseId}/channels`)).channels,
  });
  const messages = useQuery({
    queryKey: queryKeys.productions.messages(openId),
    enabled: Boolean(openId),
    queryFn: async () => (await apiFetch<{ messages: Message[] }>(`/api/bff/channels/${openId}/messages`)).messages,
  });
  const enabled = preference.data?.enabled === true;

  const open = useMutation({
    mutationFn: (kind: "dm" | "group") =>
      apiFetch<{ channel: Channel }>(`/api/bff/productions/${licenseId}/channels`, {
        body: { kind, name: groupName, memberIds: kind === "dm" ? [userId] : memberIds },
      }),
    onSuccess: async (payload) => {
      setOpenId(payload.channel.id);
      await client.invalidateQueries({ queryKey: queryKeys.productions.channels(licenseId) });
    },
  });
  const send = useMutation({
    mutationFn: () => apiFetch(`/api/bff/channels/${openId}/messages`, { body: { body } }),
    onSuccess: async () => {
      setBody("");
      await client.invalidateQueries({ queryKey: queryKeys.productions.messages(openId) });
    },
  });

  return (
    <PageContainer size="wide">
      <PageHeader title="Chat" />
      {enabled ? null : (
        <p className="text-sm">
          Chat is opt-in.{" "}
          <Link className="underline underline-offset-4" href="/app/profile">
            Turn chat on in your profile
          </Link>
        </p>
      )}
      <div className="grid gap-6 md:grid-cols-[16rem_1fr]">
        <div className="flex flex-col gap-6">
          <PageSection title="Conversations">
            {(channels.data ?? []).length ? (
              <ul className="flex flex-col gap-1">
                {(channels.data ?? []).map((channel) => (
                  <li key={channel.id}>
                    <Button
                      type="button"
                      variant={channel.id === openId ? "secondary" : "ghost"}
                      className="w-full justify-start"
                      aria-pressed={channel.id === openId}
                      onClick={() => setOpenId(channel.id)}
                    >
                      {channel.name || "Direct message"}
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No conversations yet.</p>
            )}
          </PageSection>
          {enabled ? (
            <>
              <PageSection title="Direct message">
                <form
                  className="flex flex-col gap-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    open.mutate("dm");
                  }}
                >
                  <FormField label="Person">
                    {(field) => (
                      <NativeSelect {...field} required value={userId} onChange={(event) => setUserId(event.target.value)}>
                        <option value="">Choose a person</option>
                        {people.map((person) => (
                          <option key={person.userId} value={person.userId}>
                            {personLabel(person)}
                          </option>
                        ))}
                      </NativeSelect>
                    )}
                  </FormField>
                  <Button type="submit" variant="outline" className="w-fit" disabled={open.isPending}>
                    Open direct message
                  </Button>
                </form>
              </PageSection>
              <PageSection title="Group">
                <form
                  className="flex flex-col gap-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    open.mutate("group");
                  }}
                >
                  <FormField label="Group name">
                    {(field) => <Input {...field} required value={groupName} onChange={(event) => setGroupName(event.target.value)} />}
                  </FormField>
                  <CheckboxGroup legend="Members">
                    {people.map((person) => (
                      <Checkbox
                        key={person.userId}
                        label={personLabel(person)}
                        checked={memberIds.includes(person.userId)}
                        onChange={(event) =>
                          setMemberIds((current) =>
                            event.target.checked ? [...current, person.userId] : current.filter((id) => id !== person.userId),
                          )
                        }
                      />
                    ))}
                  </CheckboxGroup>
                  <Button type="submit" variant="outline" className="w-fit" disabled={open.isPending}>
                    Create group
                  </Button>
                </form>
              </PageSection>
              <FormError error={open.error} />
            </>
          ) : null}
        </div>
        <section aria-label="Conversation" className="flex min-h-80 flex-col gap-4 rounded-lg border border-border p-4">
          {openId ? (
            <>
              <ul className="flex flex-1 flex-col gap-3">
                {(messages.data ?? []).map((message) => (
                  <li key={message.id} className="flex flex-col gap-0.5">
                    <span className="text-xs text-muted-foreground">{nameOf(message.authorUserId)}</span>
                    <span className="w-fit rounded-lg bg-muted px-3 py-2 text-sm">{message.body}</span>
                  </li>
                ))}
              </ul>
              {enabled ? (
                <form
                  className="flex items-end gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    send.mutate();
                  }}
                >
                  <FormField label="Message" className="flex-1">
                    {(field) => <Input {...field} required value={body} onChange={(event) => setBody(event.target.value)} />}
                  </FormField>
                  <Button type="submit" disabled={send.isPending}>
                    Send message
                  </Button>
                </form>
              ) : null}
              <FormError error={send.error} />
            </>
          ) : (
            <EmptyState title="Choose a conversation" description="Pick one from the list, or start a new one." />
          )}
        </section>
      </div>
    </PageContainer>
  );
}
