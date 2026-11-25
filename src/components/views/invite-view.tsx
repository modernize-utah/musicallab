"use client";

import { useState } from "react";
import { readJson } from "@/lib/api";
import { Button } from "@/components/ui/button";

export function InviteView({ token }: { token: string }) {
  const [message, setMessage] = useState("");
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">Join community</h1>
      <p className="text-sm text-muted-foreground">Use the email address that received this invite.</p>
      <Button
        type="button"
        onClick={() => {
          void fetch("/api/bff/invites", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ token }),
          })
            .then((response) => readJson(response))
            .then(() => setMessage("You joined the community."))
            .catch((error: Error) => setMessage(error.message));
        }}
      >
        Accept invite
      </Button>
      {message ? <p role="status">{message}</p> : null}
    </div>
  );
}
