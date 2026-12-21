"use client";

import { useEffect, useRef, useState } from "react";
import { muAuthIssuer, type AuthorizationMessage } from "@/lib/mu-embed";
import { FormStatus } from "@/components/common/form-field";
import { AuthRecovery } from "@/components/auth/auth-recovery";

const SIGN_IN_TIMEOUT_MS = 20_000;

function base64url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export function EmbeddedSignIn({ clientId, redirectTo }: { clientId: string; redirectTo: string }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!frameRef.current) return;
    const frame: HTMLIFrameElement = frameRef.current;
    let active = true;
    const verifierBytes = crypto.getRandomValues(new Uint8Array(32));
    const verifier = base64url(verifierBytes);
    const state = base64url(crypto.getRandomValues(new Uint8Array(32)));
    const redirectUri = `${location.origin}/sign-in/callback`;
    let finished = false;

    const timeout = window.setTimeout(() => {
      if (!active || finished) return;
      finished = true;
      setError("Sign-in timed out.");
    }, SIGN_IN_TIMEOUT_MS);

    async function start() {
      try {
        const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
        const challenge = base64url(new Uint8Array(digest));
        const authorize = new URL("/oauth/authorize", muAuthIssuer);
        authorize.searchParams.set("response_type", "code");
        authorize.searchParams.set("client_id", clientId);
        authorize.searchParams.set("redirect_uri", redirectUri);
        authorize.searchParams.set("code_challenge", challenge);
        authorize.searchParams.set("code_challenge_method", "S256");
        authorize.searchParams.set("state", state);
        authorize.searchParams.set("scope", "openid profile email");
        if (active) frame.src = authorize.toString();
      } catch {
        if (!active) return;
        finished = true;
        setError("Sign-in could not be started.");
      }
    }

    function onMessage(event: MessageEvent) {
      if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
      const message = event.data as AuthorizationMessage | null;
      if (!message || message.type !== "authorization_response" || message.state !== state || finished) return;
      if (message.error) {
        finished = true;
        setError(message.error_description || message.error);
        return;
      }
      if (!message.code) {
        finished = true;
        setError("Sign-in could not be completed.");
        return;
      }
      void finish(message.code);
    }

    async function finish(code: string) {
      if (finished) return;
      finished = true;
      setPending(true);
      try {
        const response = await fetch("/api/auth/mu-embed", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, verifier }),
        });
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        if (!active) return;
        if (!response.ok) {
          setPending(false);
          setError(body?.error || "Sign-in could not be completed.");
          return;
        }
        location.assign(redirectTo);
      } catch {
        if (!active) return;
        setPending(false);
        setError("Sign-in could not be completed.");
      }
    }

    window.addEventListener("message", onMessage);
    void start();
    return () => {
      active = false;
      window.clearTimeout(timeout);
      window.removeEventListener("message", onMessage);
    };
  }, [clientId, redirectTo, attempt]);

  if (error) {
    return (
      <AuthRecovery
        message={error}
        onRetry={() => {
          setError(null);
          setPending(false);
          setAttempt((value) => value + 1);
        }}
      />
    );
  }

  return (
    <div className="flex w-full max-w-3xl flex-col gap-3">
      <FormStatus message={pending ? "Signing in…" : "Loading sign-in…"} />
      <iframe
        ref={frameRef}
        title="Sign in with Modernize Utah"
        className="h-[min(42rem,calc(100dvh-12rem))] w-full max-w-3xl border-0 bg-background"
      />
    </div>
  );
}
