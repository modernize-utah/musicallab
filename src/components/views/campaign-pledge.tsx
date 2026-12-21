"use client";

import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { FormError, FormStatus } from "@/components/common/form-field";
import { PERK_LABELS, type PerkType } from "@/lib/campaign";
import { useCheckout, usePaymentsConfig } from "@/hooks/use-payments";
import { apiFetch } from "@/lib/api";
import { formatCents } from "@/lib/plan";

type CampaignPackage = { id: string; name: string; priceCents: number; perks: Array<{ perkType: string; quantity: number }> };

export function CampaignPledge({ slug, packages }: { slug: string; packages: CampaignPackage[] }) {
  const configured = usePaymentsConfig();
  const pledge = useMutation({
    mutationFn: (packageId: string) =>
      apiFetch<{ contribution: { id: string } }>(`/api/bff/campaigns/${slug}/pledges`, { body: { packageId } }),
  });
  const checkout = useCheckout();
  const contributionId = pledge.data?.contribution.id;

  return (
    <div className="flex flex-col gap-4">
      <ul className="grid gap-4 sm:grid-cols-2">
        {packages.map((pkg) => (
          <li key={pkg.id} className="flex flex-col gap-3 rounded-xl border border-border p-4">
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-medium">{pkg.name}</p>
              <p className="text-lg font-semibold tracking-tight">{formatCents(pkg.priceCents)}</p>
            </div>
            {pkg.perks.length ? (
              <ul className="text-sm text-muted-foreground">
                {pkg.perks.map((perk) => (
                  <li key={perk.perkType}>
                    {perk.quantity} × {PERK_LABELS[perk.perkType as PerkType] ?? perk.perkType}
                  </li>
                ))}
              </ul>
            ) : null}
            <Button type="button" className="mt-auto w-fit" disabled={pledge.isPending} onClick={() => pledge.mutate(pkg.id)}>
              Pledge
            </Button>
          </li>
        ))}
      </ul>
      <FormStatus message={pledge.isSuccess ? "Pledged." : null} />
      {configured === false ? <p className="text-sm text-muted-foreground">Online checkout is unavailable.</p> : null}
      {configured && contributionId ? (
        <Button
          type="button"
          className="w-fit"
          disabled={checkout.isPending || checkout.isSuccess}
          onClick={() => checkout.mutate({ purpose: "contribution", localId: contributionId })}
        >
          Pay with Zeffy
        </Button>
      ) : null}
      <FormError error={pledge.error ?? checkout.error} />
    </div>
  );
}
