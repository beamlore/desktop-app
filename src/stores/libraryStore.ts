import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type { LibraryMod, LibraryData } from "@/types";

interface LibraryStore {
  mods: LibraryMod[];
  isLoading: boolean;
  error: string | null;

  // Actions
  loadLibrary: () => Promise<void>;
  importMod: (sourcePath: string) => Promise<LibraryMod>;
  deleteMod: (modId: string) => Promise<void>;
  getModPath: (modId: string) => Promise<string>;
  openLibraryFolder: () => Promise<void>;
}

export const useLibraryStore = create<LibraryStore>((set, get) => ({
  mods: [],
  isLoading: false,
  error: null,

  loadLibrary: async () => {
    set({ isLoading: true, error: null });
    try {
      const data = await invoke<LibraryData>("get_library");
      set({ mods: data.mods, isLoading: false });
    } catch (e) {
      set({ error: String(e), isLoading: false });
    }
  },

  importMod: async (sourcePath) => {
    const libraryMod = await invoke<LibraryMod>("import_to_library", { sourcePath });
    set({ mods: [...get().mods, libraryMod] });
    return libraryMod;
  },

  deleteMod: async (modId) => {
    await invoke("delete_from_library", { modId });
    set({ mods: get().mods.filter((m) => m.id !== modId) });
  },

  getModPath: async (modId) => {
    return await invoke<string>("get_library_mod_path", { modId });
  },

  openLibraryFolder: async () => {
    await invoke("open_library_folder");
  },
}));
