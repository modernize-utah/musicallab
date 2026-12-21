"use client";

import Link from "next/link";
import { FormError } from "@/components/common/form-field";
import { Button } from "@/components/ui/button";

export function AuthRecovery({
  message,
  onRetry,
  homeHref = "/",
  homeLabel = "Back to home",
}: {
  message: string;
  onRetry?: () => void;
  homeHref?: string;
  homeLabel?: string;
}) {
  return (
    <div className="flex max-w-md flex-col items-start gap-3">
      <FormError error={message} />
      <div className="flex flex-wrap gap-2">
        {onRetry ? (
          <Button type="button" onClick={onRetry}>
            Try again
          </Button>
        ) : null}
        <Button variant="outline" asChild>
          <Link href={homeHref}>{homeLabel}</Link>
        </Button>
      </div>
    </div>
  );
}
