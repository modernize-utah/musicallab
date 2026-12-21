"use client";

import { useEffect } from "react";
import { useUiStore } from "@/stores/ui-store";

/** Marks the current signed-in page as holding unsaved edits. */
export function usePageDraftDirty(dirty: boolean) {
  const setPageDraftDirty = useUiStore((state) => state.setPageDraftDirty);
  useEffect(() => {
    setPageDraftDirty(dirty);
    return () => setPageDraftDirty(false);
  }, [dirty, setPageDraftDirty]);
}
