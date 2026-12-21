"use client";

import { useEffect } from "react";
import { useUiStore } from "@/stores/ui-store";

/** Marks the current view as holding unsaved tenant or profile edits. */
export function useTenantDraftDirty(dirty: boolean) {
  const setTenantDraftDirty = useUiStore((state) => state.setTenantDraftDirty);
  useEffect(() => {
    setTenantDraftDirty(dirty);
    return () => setTenantDraftDirty(false);
  }, [dirty, setTenantDraftDirty]);
}
