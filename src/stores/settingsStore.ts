import { create } from "zustand";
import type { BeamNGInfo } from "@/types";
import * as api from "@/lib/tauri";

interface SettingsState {
  beamngInfo: BeamNGInfo | null;
  isDetecting: boolean;
  error: string | null;

  // Actions
  detectBeamNG: () => Promise<void>;
  setActiveVersion: (version: string) => Promise<void>;
  openModsFolder: () => Promise<void>;
  openBeamNGFolder: () => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  beamngInfo: null,
  isDetecting: false,
  error: null,

  detectBeamNG: async () => {
    set({ isDetecting: true, error: null });
    try {
      const info = await api.detectBeamNG();
      set({ beamngInfo: info, isDetecting: false });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to detect BeamNG";
      set({ error: message, isDetecting: false });
    }
  },

  setActiveVersion: async (version: string) => {
    const { beamngInfo } = get();
    if (!beamngInfo) return;

    try {
      await api.setActiveVersion(version);
      const basePath = beamngInfo.basePath;
      const modsPath = basePath ? `${basePath}\\${version}\\mods` : null;

      set({
        beamngInfo: {
          ...beamngInfo,
          activeVersion: version,
          modsPath,
        },
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to set version";
      set({ error: message });
    }
  },

  openModsFolder: async () => {
    const { beamngInfo } = get();
    if (!beamngInfo?.activeVersion) return;

    try {
      await api.openModsFolder(beamngInfo.activeVersion);
    } catch (error) {
      console.error("Failed to open mods folder:", error);
    }
  },

  openBeamNGFolder: async () => {
    try {
      await api.openBeamNGFolder();
    } catch (error) {
      console.error("Failed to open BeamNG folder:", error);
    }
  },
}));
