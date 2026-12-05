"use client";

import { useEffect, useRef } from "react";
import { signInWithMuAuth } from "@/server/auth/actions";
import { Button } from "@/components/ui/button";

export function SignInForm({
  redirectTo = "/app",
  label = "Sign in",
  variant = "ghost",
  className,
  auto = false,
}: {
  redirectTo?: string;
  label?: string;
  variant?: "default" | "outline" | "ghost";
  className?: string;
  auto?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (auto) {
      formRef.current?.requestSubmit();
    }
  }, [auto]);

  return (
    <form ref={formRef} action={signInWithMuAuth}>
      <input type="hidden" name="redirectTo" value={redirectTo} />
      <Button type="submit" variant={variant} className={className}>
        {label}
      </Button>
    </form>
  );
}
