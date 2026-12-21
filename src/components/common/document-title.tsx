"use client";

import { useEffect } from "react";

/** Sets the tab title when a not-found boundary cannot export metadata for the current route. */
export function DocumentTitle({ title }: { title: string }) {
  useEffect(() => {
    document.title = `${title} · Musical Lab`;
  }, [title]);
  return null;
}
