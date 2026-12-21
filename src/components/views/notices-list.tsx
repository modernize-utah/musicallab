"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/common/page";
import { EmptyState, LoadingState, QueryState } from "@/components/common/states";
import { FormError } from "@/components/common/form-field";
import { cn } from "@/lib/utils";

type Notice = { id: string; body: string; readAt: string | null; source?: string };

export function NoticesList() {
  const client = useQueryClient();
  const notices = useQuery({
    queryKey: queryKeys.notices,
    queryFn: async () => (await apiFetch<{ notices: Notice[] }>("/api/bff/notices")).notices,
  });
  const [focusTarget, setFocusTarget] = useState<string | null>(null);
  const mark = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/bff/notices/${id}/read`, { method: "POST" }),
    onSuccess: async (_result, id) => {
      await client.invalidateQueries({ queryKey: queryKeys.notices });
      setFocusTarget(id);
    },
  });
  useEffect(() => {
    if (!focusTarget) return;
    document.getElementById(`notice-read-${focusTarget}`)?.focus();
  }, [focusTarget, notices.data]);

  return (
    <PageContainer>
      <PageHeader title="Notices" description="Announcements from your productions and projects." />
      <FormError error={mark.error} />
      <QueryState
        query={notices}
        loading={<LoadingState label="Loading notices…" />}
        isEmpty={(rows) => rows.length === 0}
        empty={<EmptyState title="No notices" description="Announcements sent to you appear here." />}
      >
        {(rows) => (
          <ul className="flex flex-col gap-2">
            {rows.map((notice) => (
              <li
                key={notice.id}
                className={cn(
                  "flex items-start justify-between gap-4 rounded-lg border border-border px-4 py-3 text-sm",
                  notice.readAt ? "text-muted-foreground" : "bg-muted/40",
                )}
              >
                <div className="flex flex-col gap-1">
                  <p className="text-xs text-muted-foreground">{notice.source ?? "Production announcement"}</p>
                  <p className="whitespace-pre-wrap">{notice.body}</p>
                </div>
                {notice.readAt ? (
                  <span id={`notice-read-${notice.id}`} tabIndex={-1} className="shrink-0 text-xs">
                    Read
                  </span>
                ) : (
                  <span className="sr-only">Unread</span>
                )}
                {notice.readAt ? null : (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                    disabled={mark.isPending && mark.variables === notice.id}
                    onClick={() => mark.mutate(notice.id)}
                  >
                    Mark read
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </PageContainer>
  );
}
