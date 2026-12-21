import { create } from "zustand";

type UiState = {
  navigationOpen: boolean;
  tenantDraftDirty: boolean;
  pageDraftDirty: boolean;
  setNavigationOpen: (open: boolean) => void;
  setTenantDraftDirty: (dirty: boolean) => void;
  setPageDraftDirty: (dirty: boolean) => void;
};

export const useUiStore = create<UiState>((set) => ({
  navigationOpen: false,
  tenantDraftDirty: false,
  pageDraftDirty: false,
  setNavigationOpen: (navigationOpen) => set({ navigationOpen }),
  setTenantDraftDirty: (tenantDraftDirty) => set({ tenantDraftDirty }),
  setPageDraftDirty: (pageDraftDirty) => set({ pageDraftDirty }),
}));
