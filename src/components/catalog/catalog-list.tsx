"use client";

import { useState } from "react";
import Link from "next/link";
import { EmptyState } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { CATALOG_FILTERS, catalogLabel, catalogTone } from "@/lib/lab-project";
import { formatCents } from "@/lib/plan";
import { cn } from "@/lib/utils";

export type CatalogShow = {
  slug: string;
  title: string;
  catalogStatus: string;
  premise: string;
  licensePriceCents: number;
  restrictions: string;
};

export function CatalogList({ shows }: { shows: CatalogShow[] }) {
  const [filter, setFilter] = useState<string>("all");
  const visible = filter === "all" ? shows : shows.filter((show) => show.catalogStatus === filter);

  if (!shows.length) {
    return <EmptyState title="No shows are listed." description="Listed Beta and Final shows appear here when Musical Lab makes them available." />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
        {CATALOG_FILTERS.map((chip) => (
          <Button
            key={chip.id}
            type="button"
            size="sm"
            variant={filter === chip.id ? "default" : "outline"}
            aria-pressed={filter === chip.id}
            onClick={() => setFilter(chip.id)}
          >
            {chip.label}
          </Button>
        ))}
      </div>
      {visible.length ? (
        <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
          {visible.map((show) => (
            <li key={show.slug} className="flex flex-col gap-2 px-4 py-5">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/catalog/${show.slug}`}
                  className={cn("text-xl font-semibold tracking-tight text-foreground underline-offset-4 hover:underline")}
                >
                  {show.title}
                </Link>
                <StatusBadge tone={catalogTone(show.catalogStatus)}>{catalogLabel(show.catalogStatus)}</StatusBadge>
              </div>
              {show.premise ? <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{show.premise}</p> : null}
              <p className="text-sm font-medium">{show.licensePriceCents === 0 ? "License free" : `License ${formatCents(show.licensePriceCents)}`}</p>
              {show.restrictions ? <p className="text-sm text-muted-foreground">{show.restrictions}</p> : null}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No shows match this filter." description="Try All, or pick another status." />
      )}
    </div>
  );
}
