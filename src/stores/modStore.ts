import { create } from "zustand";
import type { ModInfo } from "@/types";
import * as api from "@/lib/tauri";

interface ModState {
  mods: ModInfo[];
  isLoading: boolean;
  error: string | null;
  updatingMods: Set<string>; // Track mods being updated

  // Actions
  fetchMods: (version: string) => Promise<void>;
  toggleMod: (mod: ModInfo) => Promise<void>;
  deleteMod: (mod: ModInfo) => Promise<void>;
  addMod: (mod: ModInfo) => void;
  updateMod: (mod: ModInfo) => void;
  removeMod: (id: string) => void;
}

export const useModStore = create<ModState>((set, get) => ({
  mods: [],
  isLoading: false,
  error: null,
  updatingMods: new Set(),

  fetchMods: async (version: string) => {
    set({ isLoading: true, error: null });
    try {
      const mods = await api.getMods(version);
      set({ mods, isLoading: false });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to fetch mods";
      set({ error: message, isLoading: false, mods: [] });
    }
  },

  toggleMod: async (mod: ModInfo) => {
    const { updatingMods } = get();
    if (updatingMods.has(mod.id)) return;

    // Mark as updating
    set({ updatingMods: new Set([...updatingMods, mod.id]) });

    try {
      const updatedMod = mod.enabled
        ? await api.disableMod(mod.path)
        : await api.enableMod(mod.path);

      set((state) => ({
        mods: state.mods.map((m) => (m.id === mod.id ? updatedMod : m)),
        updatingMods: new Set([...state.updatingMods].filter((id) => id !== mod.id)),
      }));
    } catch (error) {
      // Remove from updating set on error
      set((state) => ({
        updatingMods: new Set([...state.updatingMods].filter((id) => id !== mod.id)),
        error: error instanceof Error ? error.message : "Failed to toggle mod",
      }));
    }
  },

  deleteMod: async (mod: ModInfo) => {
    try {
      await api.deleteMod(mod.path);
      set((state) => ({
        mods: state.mods.filter((m) => m.id !== mod.id),
      }));
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Failed to delete mod",
      });
    }
  },

  addMod: (mod: ModInfo) => {
    set((state) => ({
      mods: [...state.mods, mod].sort((a, b) =>
        a.name.toLowerCase().localeCompare(b.name.toLowerCase())
      ),
    }));
  },

  updateMod: (mod: ModInfo) => {
    set((state) => ({
      mods: state.mods.map((m) => (m.id === mod.id ? mod : m)),
    }));
  },

  removeMod: (id: string) => {
    set((state) => ({
      mods: state.mods.filter((m) => m.id !== id),
    }));
  },
}));
