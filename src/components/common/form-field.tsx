"use client";

import { useId } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type FieldControlProps = {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
};

/**
 * Label, control, hint, and error in one column. The control is a render prop so any input,
 * textarea, or select receives the matching id and aria attributes.
 */
export function FormField({
  label,
  description,
  error,
  className,
  children,
}: {
  label: React.ReactNode;
  description?: React.ReactNode;
  error?: string | null;
  className?: string;
  children: (props: FieldControlProps) => React.ReactNode;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [description ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })}
      {description ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {description}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** An error message announced to screen readers. Renders nothing without a message. */
export function FormError({ error, className }: { error?: unknown; className?: string }) {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : null;
  if (!message) return null;
  return (
    <p role="alert" className={cn("text-sm text-destructive", className)}>
      {message}
    </p>
  );
}

/** A polite status message, such as "Saved." Renders nothing without a message. */
export function FormStatus({ message, className }: { message?: string | null; className?: string }) {
  if (!message) return null;
  return (
    <p role="status" className={cn("text-sm text-muted-foreground", className)}>
      {message}
    </p>
  );
}
