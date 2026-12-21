"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePageDraftDirty } from "@/hooks/use-page-draft-dirty";

const UnsavedDraftContext = createContext<((id: string, dirty: boolean) => void) | null>(null);

/** Collects unsaved fields on one page and marks the shell when any of them is dirty. */
export function UnsavedDraftProvider({ children }: { children: ReactNode }) {
  const [fields, setFields] = useState<Record<string, boolean>>({});
  const setField = useCallback((id: string, dirty: boolean) => {
    setFields((current) => {
      if (Boolean(current[id]) === dirty) return current;
      if (!dirty) {
        const next = { ...current };
        delete next[id];
        return next;
      }
      return { ...current, [id]: true };
    });
  }, []);
  const dirty = Object.keys(fields).length > 0;
  usePageDraftDirty(dirty);

  const value = useMemo(() => setField, [setField]);
  return (
    <UnsavedDraftContext.Provider value={value}>
      {dirty ? <p className="text-sm text-amber-700 dark:text-amber-300">You have unsaved changes.</p> : null}
      {children}
    </UnsavedDraftContext.Provider>
  );
}

/** Reuses a parent draft collector, or starts one when this view is rendered alone. */
export function UnsavedDraftBoundary({ children }: { children: ReactNode }) {
  const existing = useContext(UnsavedDraftContext);
  if (existing) return children;
  return <UnsavedDraftProvider>{children}</UnsavedDraftProvider>;
}

/** Reports one field or form as dirty while it differs from the last saved state. */
export function useUnsavedField(id: string, dirty: boolean) {
  const setField = useContext(UnsavedDraftContext);
  useEffect(() => {
    setField?.(id, dirty);
    return () => setField?.(id, false);
  }, [dirty, id, setField]);
}

export function UnsavedDraftNotice({ dirty }: { dirty: boolean }) {
  usePageDraftDirty(dirty);
  return dirty ? <p className="text-sm text-amber-700 dark:text-amber-300">You have unsaved changes.</p> : null;
}
