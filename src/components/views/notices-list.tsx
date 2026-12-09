"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { readJson } from "@/lib/api";

type Notice = { id: string; body: string; readAt: string | null };

export function NoticesList() {
  const client = useQueryClient();
  const notices = useQuery({
    queryKey: ["notices"],
    queryFn: async () => readJson<{ notices: Notice[] }>(await fetch("/api/bff/notices")).then((body) => body.notices),
  });
  async function mark(id: string) {
    await fetch(`/api/bff/notices/${id}/read`, { method: "POST" });
    await client.invalidateQueries({ queryKey: ["notices"] });
  }
  if (notices.isLoading) return <p>Loading notices…</p>;
  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-6 py-8">
      <h1 className="text-3xl font-semibold">Notices</h1>
      <ul>
        {(notices.data ?? []).map((notice) => (
          <li key={notice.id}>
            {notice.body}{" "}
            {notice.readAt ? "Read" : <button type="button" onClick={() => mark(notice.id)}>Mark read</button>}
          </li>
        ))}
      </ul>
    </main>
  );
}
