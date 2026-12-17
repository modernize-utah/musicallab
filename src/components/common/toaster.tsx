"use client";

import { useTheme } from "next-themes";
import { Toaster as Sonner } from "sonner";

export function Toaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Sonner
      theme={resolvedTheme === "light" ? "light" : "dark"}
      // Top-right keeps toasts off the right-column forms (schedule, casts, tickets).
      position="top-right"
      closeButton
      toastOptions={{
        duration: 2_500,
        classNames: { toast: "border-border bg-popover text-popover-foreground" },
      }}
    />
  );
}
