import { create } from "zustand";
import type { ModPreview } from "@/types";

type Page = "home" | "explore" | "library" | "profiles" | "multiplayer" | "logs" | "settings";

interface UIState {
  currentPage: Page;
  importModalOpen: boolean;
  importPreview: ModPreview | null;
  pendingImportPath: string | null;
  deleteConfirmMod: string | null;
  createProfileModalOpen: boolean;
  deleteProfileId: string | null;

  // Search & filter
  searchQuery: string;
  filterEnabled: "all" | "enabled" | "disabled";
  filterType: string | null;

  // Actions
  setPage: (page: Page) => void;
  openImportModal: (preview: ModPreview, path: string) => void;
  closeImportModal: () => void;
  openDeleteConfirm: (modId: string) => void;
  closeDeleteConfirm: () => void;
  openCreateProfileModal: () => void;
  closeCreateProfileModal: () => void;
  openDeleteProfileConfirm: (profileId: string) => void;
  closeDeleteProfileConfirm: () => void;
  setSearchQuery: (query: string) => void;
  setFilterEnabled: (filter: "all" | "enabled" | "disabled") => void;
  setFilterType: (type: string | null) => void;
  clearFilters: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  currentPage: "home",
  importModalOpen: false,
  importPreview: null,
  pendingImportPath: null,
  deleteConfirmMod: null,
  createProfileModalOpen: false,
  deleteProfileId: null,
  searchQuery: "",
  filterEnabled: "all",
  filterType: null,

  setPage: (page) => set({ currentPage: page }),

  openImportModal: (preview, path) =>
    set({
      importModalOpen: true,
      importPreview: preview,
      pendingImportPath: path,
    }),

  closeImportModal: () =>
    set({
      importModalOpen: false,
      importPreview: null,
      pendingImportPath: null,
    }),

  openDeleteConfirm: (modId) => set({ deleteConfirmMod: modId }),

  closeDeleteConfirm: () => set({ deleteConfirmMod: null }),

  openCreateProfileModal: () => set({ createProfileModalOpen: true }),

  closeCreateProfileModal: () => set({ createProfileModalOpen: false }),

  openDeleteProfileConfirm: (profileId) => set({ deleteProfileId: profileId }),

  closeDeleteProfileConfirm: () => set({ deleteProfileId: null }),

  setSearchQuery: (query) => set({ searchQuery: query }),

  setFilterEnabled: (filter) => set({ filterEnabled: filter }),

  setFilterType: (type) => set({ filterType: type }),

  clearFilters: () =>
    set({
      searchQuery: "",
      filterEnabled: "all",
      filterType: null,
    }),
}));
