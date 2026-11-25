"use client";

import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { readJson } from "@/lib/api";
import type { JSONContent } from "@tiptap/core";
import { PageEditor } from "@/components/views/page-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

type Workspace = {
  project: {
    id: string;
    title: string;
    summary: string;
    slug: string;
    status: "draft" | "published";
    visibility: "listed" | "unlisted";
    publicToken: string;
  };
  assets: Array<{ id: string; label: string }>;
  links: Array<{ id: string; url: string; label: string; embeddable: boolean }>;
  events: Array<{ id: string; title: string; kind: string; startsAt: string }>;
  pages: Array<{ id: string; title: string; slug: string; status: string }>;
  needs: Array<{ id: string; title: string; capacity: number | null; ready: boolean }>;
  proposals: Array<{
    id: string;
    applicantId: string;
    status: string;
    description: string;
    guardianStatus: string;
    source: string;
  }>;
  castingComplete: boolean;
};

const emptyDoc: JSONContent = { type: "doc", content: [{ type: "paragraph" }] };

export function ProjectWorkspace({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const workspace = useQuery({
    queryKey: ["project", projectId],
    queryFn: async () => readJson<Workspace>(await fetch(`/api/bff/projects/${projectId}`)),
  });
  const [form, setForm] = useState<{
    title: string;
    summary: string;
    status: "draft" | "published";
    visibility: "listed" | "unlisted";
  } | null>(null);
  const [pageTitle, setPageTitle] = useState("");
  const [doc, setDoc] = useState<JSONContent>(emptyDoc);
  const [needTitle, setNeedTitle] = useState("");
  const [message, setMessage] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [comment, setComment] = useState("");

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["project", projectId] });
  const post = useMutation({
    mutationFn: async (body: unknown) =>
      readJson(await fetch(`/api/bff/projects/${projectId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      })),
    onSuccess: refresh,
  });
  const save = useMutation({
    mutationFn: async () =>
      readJson(await fetch(`/api/bff/projects/${projectId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title, summary, status, visibility }),
      })),
    onSuccess: refresh,
  });
  const decide = useMutation({
    mutationFn: async (input: { id: string; decision: "accept" | "decline" }) =>
      readJson(await fetch(`/api/bff/proposals/${input.id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision: input.decision, comment }),
      })),
    onSuccess: refresh,
  });

  if (workspace.isLoading) {
    return <p>Loading project…</p>;
  }
  if (workspace.isError || !workspace.data) {
    return <p role="alert">{workspace.error?.message ?? "Project not found"}</p>;
  }
  const project = workspace.data.project;
  const title = form?.title ?? project.title;
  const summary = form?.summary ?? project.summary;
  const status = form?.status ?? project.status;
  const visibility = form?.visibility ?? project.visibility;
  function updateForm(patch: Partial<NonNullable<typeof form>>) {
    setForm({ title, summary, status, visibility, ...patch });
  }

  function onSave(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{project.title}</h1>
        <p className="text-sm text-muted-foreground">
          {workspace.data.castingComplete ? "Casting is complete." : "Casting is still open."} Unlisted link: /p/
          {project.publicToken}
        </p>
      </div>
      <Tabs defaultValue="settings">
        <TabsList>
          <TabsTrigger value="settings">Settings</TabsTrigger>
          <TabsTrigger value="schedule">Schedule</TabsTrigger>
          <TabsTrigger value="content">Content</TabsTrigger>
          <TabsTrigger value="needs">Needs</TabsTrigger>
          <TabsTrigger value="proposals">Proposals</TabsTrigger>
          <TabsTrigger value="messages">Messages</TabsTrigger>
        </TabsList>
        <TabsContent value="settings">
          <form onSubmit={onSave} className="flex max-w-xl flex-col gap-3">
            <Label htmlFor="title">Title</Label>
            <Input id="title" value={title} onChange={(event) => updateForm({ title: event.target.value })} />
            <Label htmlFor="summary">Summary</Label>
            <Textarea id="summary" value={summary} onChange={(event) => updateForm({ summary: event.target.value })} />
            <Label htmlFor="status">Release</Label>
            <select id="status" className="h-8 rounded-lg border border-border bg-background px-2" value={status} onChange={(event) => updateForm({ status: event.target.value as "draft" | "published" })}>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
            </select>
            <Label htmlFor="visibility">Visibility</Label>
            <select id="visibility" className="h-8 rounded-lg border border-border bg-background px-2" value={visibility} onChange={(event) => updateForm({ visibility: event.target.value as "listed" | "unlisted" })}>
              <option value="unlisted">Unlisted link</option>
              <option value="listed">Listed</option>
            </select>
            <Button type="submit">Save project</Button>
          </form>
        </TabsContent>
        <TabsContent value="schedule" className="flex flex-col gap-3">
          <ul className="text-sm">
            {workspace.data.events.map((event) => (
              <li key={event.id}>{event.title} · {event.kind}</li>
            ))}
          </ul>
          <EventForm onCreate={(body) => post.mutate({ type: "event", ...body })} />
        </TabsContent>
        <TabsContent value="content" className="flex max-w-3xl flex-col gap-4">
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              void fetch(`/api/bff/projects/${projectId}`, { method: "POST", body: data }).then(() => refresh());
              event.currentTarget.reset();
            }}
          >
            <Label htmlFor="asset">Asset</Label>
            <Input id="asset" name="file" type="file" accept="image/*,application/pdf,audio/mpeg" required />
            <Button type="submit">Upload</Button>
          </form>
          <ul className="text-sm">
            {workspace.data.assets.map((asset) => (
              <li key={asset.id}>{asset.label}</li>
            ))}
          </ul>
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              post.mutate({ type: "link", url: linkUrl });
              setLinkUrl("");
            }}
          >
            <Label htmlFor="link-url">Link</Label>
            <Input id="link-url" value={linkUrl} onChange={(event) => setLinkUrl(event.target.value)} placeholder="https://" />
            <Button type="submit">Add link</Button>
          </form>
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              post.mutate({ type: "page", title: pageTitle, doc, status: "published" });
            }}
          >
            <Label htmlFor="page-title">Page</Label>
            <Input id="page-title" value={pageTitle} onChange={(event) => setPageTitle(event.target.value)} required />
            <PageEditor doc={doc} onChange={setDoc} />
            <Button type="submit">Save page</Button>
          </form>
        </TabsContent>
        <TabsContent value="needs" className="flex flex-col gap-3">
          <ul className="text-sm">
            {workspace.data.needs.map((need) => (
              <li key={need.id}>
                {need.title} {need.capacity == null ? "(ensemble)" : `(${need.capacity})`}{" "}
                {need.capacity == null ? (
                  <Button type="button" variant="outline" onClick={() => post.mutate({ type: "ready", needId: need.id, ready: !need.ready })}>
                    {need.ready ? "Ready" : "Mark ready"}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              post.mutate({ type: "need", title: needTitle, description: "", capacity: null, eventIds: [] });
              setNeedTitle("");
            }}
          >
            <Label htmlFor="need-title">Need</Label>
            <Input id="need-title" value={needTitle} onChange={(event) => setNeedTitle(event.target.value)} required />
            <Button type="submit">Add need</Button>
          </form>
        </TabsContent>
        <TabsContent value="proposals" className="flex flex-col gap-3">
          <Label htmlFor="decision-comment">Decision comment</Label>
          <Textarea id="decision-comment" value={comment} onChange={(event) => setComment(event.target.value)} />
          {workspace.data.proposals.length === 0 ? <p className="text-sm text-muted-foreground">No proposals yet.</p> : null}
          {workspace.data.proposals.map((proposal) => (
            <article key={proposal.id} className="rounded-lg border border-border p-3 text-sm">
              <p className="font-medium">{proposal.status} · {proposal.source} · guardian {proposal.guardianStatus}</p>
              <p>{proposal.description}</p>
              {proposal.status === "submitted" ? (
                <div className="mt-2 flex gap-2">
                  <Button type="button" onClick={() => decide.mutate({ id: proposal.id, decision: "accept" })}>Accept</Button>
                  <Button type="button" variant="outline" onClick={() => decide.mutate({ id: proposal.id, decision: "decline" })}>Decline</Button>
                </div>
              ) : null}
            </article>
          ))}
          {decide.isError ? <p role="alert">{decide.error.message}</p> : null}
        </TabsContent>
        <TabsContent value="messages">
          <form
            className="flex max-w-xl flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              post.mutate({ type: "message", body: message });
              setMessage("");
            }}
          >
            <Label htmlFor="message-body">Message accepted volunteers and staff</Label>
            <Textarea id="message-body" value={message} onChange={(event) => setMessage(event.target.value)} />
            <Button type="submit">Send</Button>
            <p className="text-sm text-muted-foreground">In-app delivery is always on. Email is sent only when someone opted in.</p>
            {post.isError ? <p role="alert">{post.error.message}</p> : null}
          </form>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function EventForm({ onCreate }: { onCreate: (body: { title: string; startsAt: string; endsAt: string; kind: string; location: string }) => void }) {
  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [kind, setKind] = useState("rehearsal");
  const [location, setLocation] = useState("");
  return (
    <form
      className="flex max-w-xl flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        onCreate({ title, startsAt, endsAt, kind, location });
      }}
    >
      <Label htmlFor="event-title">Event</Label>
      <Input id="event-title" value={title} onChange={(event) => setTitle(event.target.value)} required />
      <Label htmlFor="event-start">Starts</Label>
      <Input id="event-start" type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} required />
      <Label htmlFor="event-end">Ends</Label>
      <Input id="event-end" type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} required />
      <Label htmlFor="event-kind">Kind</Label>
      <select id="event-kind" className="h-8 rounded-lg border border-border bg-background px-2" value={kind} onChange={(event) => setKind(event.target.value)}>
        <option value="rehearsal">Rehearsal</option>
        <option value="performance">Performance</option>
        <option value="other">Other</option>
      </select>
      <Label htmlFor="event-location">Location</Label>
      <Input id="event-location" value={location} onChange={(event) => setLocation(event.target.value)} />
      <Button type="submit">Add event</Button>
    </form>
  );
}
