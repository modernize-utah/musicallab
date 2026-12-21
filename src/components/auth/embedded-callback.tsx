"use client";

import { useEffect, useState } from "react";
import { authorizationMessage } from "@/lib/mu-embed";
import { FormStatus } from "@/components/common/form-field";
import { AuthRecovery } from "@/components/auth/auth-recovery";

const CALLBACK_TIMEOUT_MS = 8_000;

export function EmbeddedCallback() {
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (window.parent !== window) {
      window.parent.postMessage(authorizationMessage(window.location.search), window.location.origin);
    }
    const timeout = window.setTimeout(() => setTimedOut(true), CALLBACK_TIMEOUT_MS);
    return () => window.clearTimeout(timeout);
  }, []);

  if (timedOut) {
    return (
      <AuthRecovery message="Sign-in did not finish." homeHref="/sign-in" homeLabel="Back to sign in" />
    );
  }

  return <FormStatus message="Signing in…" />;
}
