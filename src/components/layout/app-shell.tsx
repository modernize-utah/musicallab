"use client";

import { MenuIcon } from "lucide-react";
import { AccountMenu, type AccountUser } from "@/components/layout/account-menu";
import { AppNav } from "@/components/layout/app-nav";
import { CompanySwitcher } from "@/components/layout/company-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { UnsavedNavigationGuard } from "@/components/common/unsaved-navigation-guard";
import { useUiStore } from "@/stores/ui-store";

export function AppShell({ user, children }: { user: AccountUser; children: React.ReactNode }) {
  const open = useUiStore((state) => state.navigationOpen);
  const setOpen = useUiStore((state) => state.setNavigationOpen);

  return (
    <div className="flex min-h-full flex-1">
      <aside className="hidden w-60 shrink-0 overflow-y-auto border-r border-border p-4 md:block">
        <p className="px-2.5 pb-4 text-sm font-semibold tracking-tight">Musical Lab</p>
        <AppNav />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-2 md:px-6">
          <div className="flex min-w-0 items-center gap-2 md:hidden">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button type="button" variant="outline" size="icon" aria-label="Open navigation">
                  <MenuIcon />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[min(100%,20rem)] overflow-y-auto p-0">
                <SheetHeader className="border-b border-border px-4 py-3">
                  <SheetTitle>Musical Lab</SheetTitle>
                </SheetHeader>
                <div className="px-2 py-3">
                  <AppNav onNavigate={() => setOpen(false)} />
                </div>
              </SheetContent>
            </Sheet>
            <p className="truncate text-sm font-semibold tracking-tight">Musical Lab</p>
          </div>
          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
            <CompanySwitcher />
            <ThemeToggle />
            <AccountMenu user={user} />
          </div>
        </header>
        <main id="main" className="flex-1 p-4 md:p-6">
          {children}
        </main>
        <UnsavedNavigationGuard />
      </div>
    </div>
  );
}
