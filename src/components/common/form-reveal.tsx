"use client";

import { Button } from "@/components/ui/button";

/** Keeps a secondary form closed until the person asks for it. */
export function FormReveal({
  label,
  open,
  onOpen,
  children,
}: {
  label: string;
  open: boolean;
  onOpen: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4">
      <Button type="button" variant="outline" className="w-fit" aria-expanded={open} onClick={onOpen}>
        {label}
      </Button>
      {open ? children : null}
    </div>
  );
}
