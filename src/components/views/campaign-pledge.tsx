"use client";

import { useState } from "react";
import { readJson } from "@/lib/api";
import { formatCents } from "@/lib/plan";
import { Button } from "@/components/ui/button";

export function CampaignPledge({
  slug,
  packages,
}: {
  slug: string;
  packages: Array<{ id: string; name: string; priceCents: number; perks: Array<{ perkType: string; quantity: number }> }>;
}) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  return (
    <ul className="flex flex-col gap-4">
      {packages.map((pkg) => (
        <li key={pkg.id} className="space-y-2">
          <p>
            {pkg.name} {formatCents(pkg.priceCents)}
          </p>
          <ul>
            {pkg.perks.map((perk) => (
              <li key={perk.perkType}>
                {perk.quantity} {perk.perkType}
              </li>
            ))}
          </ul>
          <Button
            type="button"
            onClick={() => {
              setError("");
              void (async () => {
                try {
                  await readJson(
                    await fetch(`/api/bff/campaigns/${slug}/pledges`, {
                      method: "POST",
                      headers: { "content-type": "application/json" },
                      body: JSON.stringify({ packageId: pkg.id }),
                    }),
                  );
                  setMessage("Pledged.");
                } catch (reason) {
                  setError(reason instanceof Error ? reason.message : "Pledge failed");
                }
              })();
            }}
          >
            Pledge
          </Button>
        </li>
      ))}
      {message ? <p>{message}</p> : null}
      {error ? <p role="alert">{error}</p> : null}
    </ul>
  );
}
