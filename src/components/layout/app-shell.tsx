"use client";

import { useQuery } from "@tanstack/react-query";
import { MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { readJson } from "@/lib/api";
import { AccountMenu } from "@/components/layout/account-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useUiStore } from "@/stores/ui-store";

const links = [
  { href: "/app", label: "Overview" },
  { href: "/app/pitches", label: "Pitches" },
  { href: "/app/lab-projects", label: "Lab projects" },
  { href: "/app/productions", label: "Productions" },
  { href: "/app/staff/pitches", label: "Pitch queue", staff: true },
  { href: "/app/projects", label: "Projects" },
  { href: "/app/community", label: "Community" },
  { href: "/app/applications", label: "Applications" },
  { href: "/app/inbox", label: "Inbox" },
  { href: "/app/guardian", label: "Guardian" },
  { href: "/app/profile", label: "Profile" },
  { href: "/app/settings", label: "Branding" },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const membership = useQuery({
    queryKey: ["platform-me"],
    queryFn: async () => readJson<{ role: string }>(await fetch("/api/bff/platform/me")),
  });
  const visible = links.filter((link) => !("staff" in link && link.staff) || membership.data?.role === "staff");
  return (
    <nav aria-label="Application" className="flex flex-col gap-1">
      {visible.map((link) => {
        const current = link.href === "/app" ? pathname === "/app" : pathname.startsWith(link.href);
        return (
          <Button
            key={link.href}
            variant={current ? "secondary" : "ghost"}
            className="justify-start"
            asChild
          >
            <Link href={link.href} aria-current={current ? "page" : undefined} onClick={onNavigate}>
              {link.label}
            </Link>
          </Button>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const open = useUiStore((state) => state.navigationOpen);
  const setOpen = useUiStore((state) => state.setNavigationOpen);

  return (
    <div className="flex min-h-full flex-1">
      <aside className="hidden w-60 shrink-0 border-r border-border p-4 md:block">
        <p className="px-2.5 pb-4 text-sm font-semibold">Musical Lab</p>
        <NavLinks />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between gap-3 border-b border-border px-4 md:px-6">
          <div className="flex items-center gap-2 md:hidden">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button type="button" variant="outline" size="icon" aria-label="Open navigation">
                  <MenuIcon />
                </Button>
              </SheetTrigger>
              <SheetContent side="left">
                <SheetHeader>
                  <SheetTitle>Musical Lab</SheetTitle>
                </SheetHeader>
                <div className="px-4">
                  <NavLinks onNavigate={() => setOpen(false)} />
                </div>
              </SheetContent>
            </Sheet>
            <p className="text-sm font-semibold">Musical Lab</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <AccountMenu />
          </div>
        </header>
        <main id="main" className="flex-1 p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
