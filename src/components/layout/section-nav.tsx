"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { useLabProject } from "@/hooks/use-lab-project";
import { cn } from "@/lib/utils";

type Tab = { href: string; label: string; match?: string };

/**
 * Breadcrumb and tabs for a project or production. The page below owns the `h1`, so the
 * section name here is plain text.
 */
function SectionNav({
  parent,
  name,
  tabs,
  label,
}: {
  parent: { href: string; label: string };
  name: string | undefined;
  tabs: Tab[];
  label: string;
}) {
  const pathname = usePathname();
  const home = tabs[0]?.href;
  const isCurrent = (tab: Tab) =>
    tab.href === home
      ? pathname === home || (tab.match !== undefined && pathname.startsWith(tab.match))
      : pathname.startsWith(tab.match ?? tab.href);

  return (
    <div className="mx-auto mb-6 flex w-full max-w-5xl flex-col gap-3">
      <nav aria-label="Breadcrumb">
        <ol className="flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
          <li>
            <Link className="hover:text-foreground" href={parent.href}>
              {parent.label}
            </Link>
          </li>
          <li aria-hidden="true">
            <ChevronRightIcon className="size-4" />
          </li>
          <li className="truncate font-medium text-foreground">{name ?? "…"}</li>
        </ol>
      </nav>
      <nav aria-label={label} className="-mx-4 overflow-x-auto border-b border-border px-4 md:mx-0 md:px-0">
        <ul className="flex min-w-max gap-1">
          {tabs.map((tab) => {
            const current = isCurrent(tab);
            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "-mb-px inline-flex h-9 items-center border-b-2 px-3 text-sm whitespace-nowrap transition-colors",
                    current
                      ? "border-primary font-medium text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

export function LabProjectNav() {
  const projectId = useParams<{ id: string }>().id;
  const project = useLabProject(projectId);
  const base = `/app/lab-projects/${projectId}`;
  return (
    <SectionNav
      label="Project sections"
      parent={{ href: "/app/lab-projects", label: "Lab projects" }}
      name={project.data?.title ?? (project.isError ? "Project" : undefined)}
      tabs={[
        { href: base, label: "Overview", match: `${base}/versions` },
        { href: `${base}/script`, label: "Script" },
        { href: `${base}/songs`, label: "Songs" },
        { href: `${base}/assets`, label: "Assets" },
        { href: `${base}/plan`, label: "Plan" },
        { href: `${base}/campaign`, label: "Campaign" },
        { href: `${base}/demo`, label: "Demo" },
        { href: `${base}/vetting`, label: "Vetting" },
        { href: `${base}/beta`, label: "Beta materials" },
        { href: `${base}/terms`, label: "Terms" },
        { href: `${base}/polish`, label: "Polish" },
      ]}
    />
  );
}

export function ProductionNav() {
  const licenseId = useParams<{ licenseId: string }>().licenseId;
  const productions = useQuery({
    queryKey: queryKeys.productions.list,
    queryFn: () => apiFetch<{ productions: Array<{ id: string; title: string }> }>("/api/bff/productions"),
  });
  const base = `/app/productions/${licenseId}`;
  const production = productions.data?.productions.find((row) => row.id === licenseId);
  return (
    <SectionNav
      label="Production sections"
      parent={{ href: "/app/productions", label: "Productions" }}
      name={production?.title ?? (productions.isPending ? undefined : "Production")}
      tabs={[
        { href: base, label: "Script", match: `${base}/scenes` },
        { href: `${base}/people`, label: "People" },
        { href: `${base}/auditions/new`, label: "Auditions", match: `${base}/auditions` },
        { href: `${base}/casts`, label: "Casts" },
        { href: `${base}/schedule`, label: "Schedule" },
        { href: `${base}/announce`, label: "Announcements" },
        { href: `${base}/chat`, label: "Chat" },
        { href: `${base}/tickets`, label: "Tickets" },
        { href: `${base}/program`, label: "Program" },
        { href: `${base}/feedback`, label: "Feedback" },
      ]}
    />
  );
}
