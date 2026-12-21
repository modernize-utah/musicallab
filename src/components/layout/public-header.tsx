"use client";

import { MenuIcon } from "lucide-react";
import Link from "next/link";
import { SignInForm } from "@/components/auth/sign-in-form";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const links: Array<{ href: string; label: string }> = [{ href: "/catalog", label: "Catalog" }];

export function PublicHeader() {
  return (
    <header className="border-b border-border bg-background/80 backdrop-blur-sm">
      <div className="mx-auto flex min-h-14 w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-2 md:px-6">
        <Link href="/" className="min-w-0 text-base font-semibold tracking-tight break-words md:text-lg">
          Musical Lab
        </Link>
        <nav aria-label="Primary" className="hidden flex-wrap items-center gap-2 md:flex">
          {links.map((link) => (
            <Button key={link.href} variant="ghost" asChild>
              <Link href={link.href}>{link.label}</Link>
            </Button>
          ))}
          <SignInForm />
          <ThemeToggle />
        </nav>
        <div className="flex flex-wrap items-center gap-2 md:hidden">
          <ThemeToggle />
          <Sheet>
            <SheetTrigger asChild>
              <Button type="button" variant="outline" size="icon" aria-label="Open menu">
                <MenuIcon />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[min(100%,20rem)]">
              <SheetHeader>
                <SheetTitle>Musical Lab</SheetTitle>
              </SheetHeader>
              <nav aria-label="Mobile" className="flex flex-col gap-2 px-4">
                {links.map((link) => (
                  <Button key={link.href} variant="ghost" className="min-h-11 w-full justify-start" asChild>
                    <Link href={link.href}>{link.label}</Link>
                  </Button>
                ))}
                <SignInForm className="min-h-11 w-full justify-start" />
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
