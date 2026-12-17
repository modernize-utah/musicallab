"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { NativeSelect } from "@/components/common/native-select";
import { PageContainer, PageHeader } from "@/components/common/page";
import { apiFetch } from "@/lib/api";

type Result = { marked: string[]; already: string[] };

export function DoorDesk() {
  const [token, setToken] = useState("");
  const [mode, setMode] = useState<"ticket" | "group">("group");
  const scan = useMutation({
    mutationFn: () => apiFetch<Result>("/api/bff/check-in", { body: { token: token.trim(), mode } }),
    onSuccess: () => setToken(""),
  });
  const result = scan.data;

  return (
    <PageContainer size="narrow">
      <PageHeader title="Door" description="Scan or type the token from a ticket. A group token checks in every ticket in the order." />
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          scan.mutate();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
          <FormField label="Token">
            {(field) => <Input {...field} required autoFocus autoComplete="off" value={token} onChange={(event) => setToken(event.target.value)} />}
          </FormField>
          <FormField label="Mode">
            {(field) => (
              <NativeSelect {...field} value={mode} onChange={(event) => setMode(event.target.value as "ticket" | "group")}>
                <option value="ticket">Single ticket</option>
                <option value="group">Whole order</option>
              </NativeSelect>
            )}
          </FormField>
        </div>
        <Button type="submit" size="lg" disabled={scan.isPending}>
          Check in
        </Button>
      </form>
      <FormError error={scan.error} />
      <FormStatus
        message={result ? `Checked in ${result.marked.length}${result.already.length ? `, ${result.already.length} already in` : ""}` : null}
      />
      {result ? (
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border text-sm">
          {result.marked.map((id, index) => (
            <li key={id} className="px-4 py-2 text-emerald-700 dark:text-emerald-300">
              Ticket {index + 1} checked in
            </li>
          ))}
          {result.already.map((id, index) => (
            <li key={id} className="px-4 py-2 text-muted-foreground">
              Ticket {result.marked.length + index + 1} already in
            </li>
          ))}
        </ul>
      ) : null}
    </PageContainer>
  );
}
