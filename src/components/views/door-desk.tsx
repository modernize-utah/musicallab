"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError, FormField, FormStatus } from "@/components/common/form-field";
import { NativeSelect } from "@/components/common/native-select";
import { ConfirmButton } from "@/components/common/confirm-button";
import { PageContainer, PageHeader } from "@/components/common/page";
import { apiFetch } from "@/lib/api";

type DoorTicket = { id: string; who: string; seat: string | null; checkedIn: boolean; state?: "checked in" | "already in" };
type Preview = { tickets: DoorTicket[] };
type Result = { marked: string[]; already: string[]; tickets: DoorTicket[] };

export function DoorDesk() {
  const [token, setToken] = useState("");
  const [mode, setMode] = useState<"ticket" | "group">("ticket");
  const [preview, setPreview] = useState<Preview | null>(null);
  const scan = useMutation({
    mutationFn: () => apiFetch<Result>("/api/bff/check-in", { body: { token: token.trim(), mode } }),
    onSuccess: () => {
      setToken("");
      setPreview(null);
    },
  });
  const lookup = useMutation({
    mutationFn: () => apiFetch<Preview>("/api/bff/check-in/preview", { body: { token: token.trim(), mode: "group" } }),
    onSuccess: (body) => setPreview(body),
  });
  const result = scan.data;
  const who = result?.tickets.find((ticket) => ticket.state === "checked in")?.who ?? result?.tickets[0]?.who;

  return (
    <PageContainer size="narrow">
      <PageHeader title="Door" description="Scan or type one ticket token. Whole-order mode lists the party before anyone is marked." />
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (mode === "group") lookup.mutate();
          else scan.mutate();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
          <FormField label="Token">
            {(field) => (
              <Input
                {...field}
                required
                autoFocus
                autoComplete="off"
                className="h-12 min-w-0 break-all text-lg"
                value={token}
                onChange={(event) => {
                  setToken(event.target.value);
                  setPreview(null);
                }}
              />
            )}
          </FormField>
          <FormField label="Mode">
            {(field) => (
              <NativeSelect
                {...field}
                value={mode}
                onChange={(event) => {
                  setMode(event.target.value as "ticket" | "group");
                  setPreview(null);
                }}
              >
                <option value="ticket">Single ticket</option>
                <option value="group">Whole order</option>
              </NativeSelect>
            )}
          </FormField>
        </div>
        {mode === "ticket" ? (
          <Button type="submit" size="lg" className="min-h-11" disabled={scan.isPending}>
            Check in
          </Button>
        ) : (
          <Button type="submit" size="lg" className="min-h-11" disabled={lookup.isPending}>
            Check in
          </Button>
        )}
      </form>
      <FormError error={scan.error ?? lookup.error} />
      {preview ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium">This party is not checked in yet.</p>
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border text-sm">
            {preview.tickets.map((ticket) => (
              <li key={ticket.id} className="px-4 py-2">
                {ticket.who}
                {ticket.seat ? ` · Seat ${ticket.seat}` : ""}
                {ticket.checkedIn ? " · already in" : ""}
              </li>
            ))}
          </ul>
          <ConfirmButton
            title="Check in this party?"
            description="Every ticket on this order will be marked."
            confirmLabel="Check in party"
            onConfirm={() => scan.mutate()}
          >
            Check in party
          </ConfirmButton>
        </div>
      ) : null}
      <FormStatus
        message={
          result
            ? `${who ? `${who} · ` : ""}Checked in ${result.marked.length}${result.already.length ? `, ${result.already.length} already in` : ""}`
            : null
        }
      />
      {result ? (
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border text-sm">
          {result.tickets.map((ticket) => (
            <li
              key={ticket.id}
              className={ticket.state === "checked in" ? "px-4 py-2 text-emerald-700 dark:text-emerald-300" : "px-4 py-2 text-muted-foreground"}
            >
              {ticket.who} {ticket.state}
            </li>
          ))}
        </ul>
      ) : null}
    </PageContainer>
  );
}
