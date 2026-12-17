"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageContainer, PageHeader } from "@/components/common/page";
import { queryKeys } from "@/lib/query-keys";

type Asset = { id: string; label: string; tags: string[]; uploaderEmail: string };

export function AssetLibrary({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const assets = useQuery({
    queryKey: queryKeys.labProjects.assets(projectId),
    queryFn: async () => apiFetch<{ canWrite: boolean; assets: Asset[] }>(`/api/bff/lab-projects/${projectId}/assets`),
  });
  const [label, setLabel] = useState("");
  const [tags, setTags] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const upload = useMutation({
    mutationFn: async () => {
      const form = new FormData();
      form.set("label", label);
      form.set("tags", tags);
      if (file) form.set("file", file);
      return apiFetch(`/api/bff/lab-projects/${projectId}/assets`, { method: "POST", body: form });
    },
    onSuccess: () => {
      setLabel("");
      setTags("");
      setFile(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.labProjects.assets(projectId) });
    },
  });
  const rows = assets.data?.assets ?? [];

  return (
    <PageContainer>
      <PageHeader title="Assets" />
      {assets.isPending ? <p className="text-sm text-muted-foreground">Loading assets…</p> : null}
      {assets.error || upload.error ? <p role="alert">{(assets.error ?? upload.error)?.message}</p> : null}
      {assets.data && rows.length === 0 ? <p className="text-sm">No assets yet.</p> : null}
      {rows.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {rows.map((asset) => (
            <li key={asset.id}>
              <a className="underline underline-offset-4" href={`/api/bff/lab-projects/${projectId}/assets/${asset.id}`}>
                {asset.label}
              </a>
              <p className="text-sm text-muted-foreground">{asset.tags.join(", ")}</p>
              <p className="text-sm">{asset.uploaderEmail}</p>
            </li>
          ))}
        </ul>
      ) : null}
      {assets.data?.canWrite ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            upload.mutate();
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="asset-file">Asset file</Label>
            <Input id="asset-file" type="file" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="asset-label">Label</Label>
            <Input id="asset-label" value={label} onChange={(event) => setLabel(event.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="asset-tags">Tags</Label>
            <Input id="asset-tags" value={tags} onChange={(event) => setTags(event.target.value)} />
          </div>
          <Button type="submit" disabled={upload.isPending || !label.trim() || !file}>
            Upload
          </Button>
        </form>
      ) : null}
    </PageContainer>
  );
}
