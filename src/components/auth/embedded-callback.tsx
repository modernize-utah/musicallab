"use client";

import { useEffect } from "react";
import { authorizationMessage } from "@/server/auth/mu-embed";

export function EmbeddedCallback() {
  useEffect(() => {
    if (window.parent === window) return;
    window.parent.postMessage(authorizationMessage(window.location.search), window.location.origin);
  }, []);

  return <p>Signing in.</p>;
}
