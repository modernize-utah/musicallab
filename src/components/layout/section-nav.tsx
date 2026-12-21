"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronDownIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { useLabProject } from "@/hooks/use-lab-project";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type SectionTab = { href: string; label: string; match?: string };

export type SectionGroup = {
  id: string;
  label: string;
  tabs: SectionTab[];
};

function tabIsCurrent(pathname: string, tab: SectionTab, homeHref: string | undefined) {
  if (homeHref && tab.href === homeHref) {
    return pathname === homeHref || (tab.match !== undefined && pathname.startsWith(tab.match));
  }
  return pathname === tab.href || pathname.startsWith(`${tab.href}/`) || (tab.match !== undefined && pathname.startsWith(tab.match));
}

function tabClass(current: boolean) {
  return cn(
    "-mb-px inline-flex min-h-11 items-center border-b-2 px-3 text-sm whitespace-nowrap transition-colors md:min-h-9",
    current
      ? "border-primary font-medium text-foreground"
      : "border-transparent text-muted-foreground hover:text-foreground",
  );
}

/**
 * Breadcrumb and section tabs for a project or production. The page below owns the `h1`, so the
 * section name here is plain text. Primary tabs stay visible; secondary tabs live in named groups.
 */
export function SectionNav({
  parent,
  name,
  primary,
  groups,
  label,
}: {
  parent: { href: string; label: string };
  name: string | undefined;
  primary: SectionTab[];
  groups: SectionGroup[];
  label: string;
}) {
  const pathname = usePathname();
  const home = primary[0]?.href;
  const activeGrouped = groups.flatMap((group) => group.tabs).find((tab) => tabIsCurrent(pathname, tab, home));
  const pinned =
    activeGrouped && !primary.some((tab) => tab.href === activeGrouped.href) ? activeGrouped : undefined;

  return (
    <div className="mx-auto mb-6 flex w-full min-w-0 max-w-5xl flex-col gap-3">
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
      <nav aria-label={label} className="min-w-0 overflow-x-auto border-b border-border">
        <ul className="flex min-w-0 flex-wrap items-end gap-1">
          {primary.map((tab) => {
            const current = tabIsCurrent(pathname, tab, home);
            return (
              <li key={tab.href}>
                <Link href={tab.href} aria-current={current ? "page" : undefined} className={tabClass(current)}>
                  {tab.label}
                </Link>
              </li>
            );
          })}
          {pinned ? (
            <li key={`pinned-${pinned.href}`}>
              <Link href={pinned.href} aria-current="page" className={tabClass(true)}>
                {pinned.label}
              </Link>
            </li>
          ) : null}
          {groups.map((group) => {
            const groupCurrent = group.tabs.some((tab) => tabIsCurrent(pathname, tab, home));
            return (
              <li key={group.id}>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      className={cn(
                        tabClass(groupCurrent),
                        "rounded-none px-3 hover:bg-transparent data-open:bg-transparent",
                      )}
                      aria-current={groupCurrent ? "true" : undefined}
                    >
                      {group.label}
                      <ChevronDownIcon className="size-4 opacity-70" aria-hidden="true" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="min-w-44">
                    {group.tabs.map((tab) => {
                      const current = tabIsCurrent(pathname, tab, home);
                      return (
                        <DropdownMenuItem key={tab.href} asChild>
                          <Link href={tab.href} aria-current={current ? "page" : undefined}>
                            {tab.label}
                          </Link>
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

/** Primary Overview plus Writing / Planning / Package groups for a lab project. */
export function labProjectSections(projectId: string) {
  const base = `/app/lab-projects/${projectId}`;
  return {
    primary: [{ href: base, label: "Overview", match: `${base}/versions` }] satisfies SectionTab[],
    groups: [
      {
        id: "writing",
        label: "Writing",
        tabs: [
          { href: `${base}/script`, label: "Script" },
          { href: `${base}/songs`, label: "Songs" },
          { href: `${base}/assets`, label: "Assets" },
        ],
      },
      {
        id: "planning",
        label: "Planning",
        tabs: [
          { href: `${base}/plan`, label: "Plan" },
          { href: `${base}/campaign`, label: "Campaign" },
        ],
      },
      {
        id: "package",
        label: "Package",
        tabs: [
          { href: `${base}/demo`, label: "Demo" },
          { href: `${base}/vetting`, label: "Vetting" },
          { href: `${base}/beta`, label: "Beta materials" },
          { href: `${base}/terms`, label: "Terms" },
          { href: `${base}/polish`, label: "Polish" },
        ],
      },
    ] satisfies SectionGroup[],
  };
}

/** Primary Script / People / Schedule plus Casting / Communicate / Show day groups. */
export function productionSections(licenseId: string) {
  const base = `/app/productions/${licenseId}`;
  return {
    primary: [
      { href: base, label: "Script", match: `${base}/scenes` },
      { href: `${base}/people`, label: "People" },
      { href: `${base}/schedule`, label: "Schedule" },
    ] satisfies SectionTab[],
    groups: [
      {
        id: "casting",
        label: "Casting",
        tabs: [
          { href: `${base}/auditions/new`, label: "Auditions", match: `${base}/auditions` },
          { href: `${base}/casts`, label: "Casts" },
        ],
      },
      {
        id: "communicate",
        label: "Communicate",
        tabs: [
          { href: `${base}/announce`, label: "Announcements" },
          { href: `${base}/chat`, label: "Chat" },
        ],
      },
      {
        id: "show-day",
        label: "Show day",
        tabs: [
          { href: `${base}/tickets`, label: "Tickets" },
          { href: `${base}/program`, label: "Program" },
          { href: `${base}/feedback`, label: "Feedback" },
        ],
      },
    ] satisfies SectionGroup[],
  };
}

export function LabProjectNav() {
  const projectId = useParams<{ id: string }>().id;
  const project = useLabProject(projectId);
  const sections = labProjectSections(projectId);
  return (
    <SectionNav
      label="Project sections"
      parent={{ href: "/app/lab-projects", label: "Lab projects" }}
      name={project.data?.title ?? (project.isError ? "Project" : undefined)}
      primary={sections.primary}
      groups={sections.groups}
    />
  );
}

export function ProductionNav() {
  const licenseId = useParams<{ licenseId: string }>().licenseId;
  const productions = useQuery({
    queryKey: queryKeys.productions.list,
    queryFn: () => apiFetch<{ productions: Array<{ id: string; title: string }> }>("/api/bff/productions"),
  });
  const sections = productionSections(licenseId);
  const production = productions.data?.productions.find((row) => row.id === licenseId);
  return (
    <SectionNav
      label="Production sections"
      parent={{ href: "/app/productions", label: "Productions" }}
      name={production?.title ?? (productions.isPending ? undefined : "Production")}
      primary={sections.primary}
      groups={sections.groups}
    />
  );
}
