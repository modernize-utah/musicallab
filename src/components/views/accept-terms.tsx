"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { readJson } from "@/lib/api";

export function AcceptTerms({ slug }: { slug: string }) {
  const [companyName, setCompanyName] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  return (
    <form
      className="flex max-w-sm flex-col gap-3"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError("");
        try {
          const body = await readJson<{ license: { id: string } }>(
            await fetch(`/api/bff/catalog/${slug}/licenses`, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ companyName }),
            }),
          );
          window.location.assign(`/app/productions/${body.license.id}`);
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : "Request failed");
          setPending(false);
        }
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="company-name">Company name</Label>
        <Input id="company-name" value={companyName} onChange={(event) => setCompanyName(event.target.value)} />
      </div>
      {error ? <p>{error}</p> : null}
      <Button type="submit" disabled={pending}>
        Accept terms
      </Button>
    </form>
  );
}
