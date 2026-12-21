"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { usePlatformMe } from "@/hooks/use-platform";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type NavLink = {
  href: string;
  label: string;
  /** Exact pathname match. Default is prefix match, except `/app`. */
  exact?: boolean;
};

export type NavGroup = {
  id: string;
  label: string | null;
  staff?: boolean;
  links: NavLink[];
};

/** Grouped application destinations. Staff tools stay behind the staff flag. */
export const navGroups: NavGroup[] = [
  {
    id: "overview",
    label: null,
    links: [{ href: "/app", label: "Overview", exact: true }],
  },
  {
    id: "create",
    label: "Create",
    links: [
      { href: "/app/pitches", label: "Pitches" },
      { href: "/app/lab-projects", label: "Lab projects" },
    ],
  },
  {
    id: "produce",
    label: "Produce",
    links: [
      { href: "/app/productions", label: "Productions" },
      { href: "/catalog", label: "Catalog" },
    ],
  },
  {
    id: "inbox",
    label: "Stay updated",
    links: [
      { href: "/app/notices", label: "Notices" },
      { href: "/app/notes", label: "Notes" },
    ],
  },
  {
    id: "staff",
    label: "Staff",
    staff: true,
    links: [{ href: "/app/staff/pitches", label: "Pitch queue" }],
  },
];

function isCurrent(pathname: string, link: NavLink) {
  if (link.exact || link.href === "/app") {
    return pathname === link.href;
  }
  return pathname === link.href || pathname.startsWith(`${link.href}/`);
}

export function AppNav({ onNavigate, className }: { onNavigate?: () => void; className?: string }) {
  const pathname = usePathname();
  const membership = usePlatformMe();
  const groups = navGroups.filter((group) => !group.staff || membership.data?.role === "staff");

  return (
    <nav aria-label="Application" className={cn("flex flex-col gap-4", className)}>
      {groups.map((group) => (
        <div key={group.id} className="flex flex-col gap-1">
          {group.label ? (
            <p className="px-2.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">{group.label}</p>
          ) : null}
          <ul className="flex flex-col gap-1">
            {group.links.map((link) => {
              const current = isCurrent(pathname, link);
              return (
                <li key={link.href}>
                  <Button
                    variant={current ? "secondary" : "ghost"}
                    className="w-full min-h-11 justify-start md:min-h-8"
                    asChild
                  >
                    <Link href={link.href} aria-current={current ? "page" : undefined} onClick={onNavigate}>
                      {link.label}
                    </Link>
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
