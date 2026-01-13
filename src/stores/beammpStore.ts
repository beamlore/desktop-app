import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { BeamMPInfo, BeamMPServer } from "@/types";
import * as api from "@/lib/tauri";

interface BeamMPStore {
  info: BeamMPInfo | null;
  servers: BeamMPServer[];
  favorites: string[];
  multiplayerMode: boolean;
  isDetecting: boolean;
  isLoadingServers: boolean;
  isLaunching: boolean;
  error: string | null;
  searchQuery: string;
  sortBy: "players" | "name" | "map";
  showOfficial: boolean;
  showEmpty: boolean;
  detectBeamMP: () => Promise<void>;
  fetchServers: () => Promise<void>;
  launchMultiplayer: (profileId: string, version: string) => Promise<void>;
  connectToServer: (server: BeamMPServer, profileId: string, version: string) => Promise<void>;
  setLauncherPath: (path: string | null) => Promise<void>;
  toggleFavorite: (ip: string) => void;
  setMultiplayerMode: (enabled: boolean) => void;
  setSearchQuery: (query: string) => void;
  setSortBy: (sort: "players" | "name" | "map") => void;
  setShowOfficial: (show: boolean) => void;
  setShowEmpty: (show: boolean) => void;
  clearError: () => void;
}

export const useBeamMPStore = create<BeamMPStore>()(
  persist(
    (set, get) => ({
      info: null,
      servers: [],
      favorites: [],
      multiplayerMode: false,
      isDetecting: false,
      isLoadingServers: false,
      isLaunching: false,
      error: null,
      searchQuery: "",
      sortBy: "players",
      showOfficial: true,
      showEmpty: false,

      detectBeamMP: async () => {
        set({ isDetecting: true, error: null });
        try {
          const info = await api.detectBeamMP();
          set({ info, isDetecting: false });
        } catch (error) {
          const message = error instanceof Error ? error.message : "Failed to detect BeamMP";
          set({ error: message, isDetecting: false });
        }
      },

      fetchServers: async () => {
        set({ isLoadingServers: true, error: null });
        try {
          const servers = await api.fetchBeamMPServers();
          set({ servers, isLoadingServers: false });
        } catch (error) {
          const message = error instanceof Error ? error.message : "Failed to fetch servers";
          set({ error: message, isLoadingServers: false });
        }
      },

      launchMultiplayer: async (profileId: string, version: string) => {
        set({ isLaunching: true, error: null });
        const startTime = Date.now();
        const MIN_LAUNCH_ANIMATION = 3000;

        try {
          await api.launchBeamMP(profileId, version);
        } catch (error) {
          const message = error instanceof Error ? error.message : "Failed to launch BeamMP";
          set({ error: message });
        } finally {
          const elapsed = Date.now() - startTime;
          if (elapsed < MIN_LAUNCH_ANIMATION) {
            await new Promise((r) => setTimeout(r, MIN_LAUNCH_ANIMATION - elapsed));
          }
          set({ isLaunching: false });
        }
      },

      connectToServer: async (server: BeamMPServer, profileId: string, version: string) => {
        set({ isLaunching: true, error: null });
        const startTime = Date.now();
        const MIN_LAUNCH_ANIMATION = 3000;

        try {
          await api.sendBeamMPConnect({
            ip: server.ip,
            port: server.port,
            name: server.name,
          });
          await api.launchBeamMP(profileId, version);
        } catch (error) {
          const message = error instanceof Error ? error.message : "Failed to connect to server";
          set({ error: message });
        } finally {
          const elapsed = Date.now() - startTime;
          if (elapsed < MIN_LAUNCH_ANIMATION) {
            await new Promise((r) => setTimeout(r, MIN_LAUNCH_ANIMATION - elapsed));
          }
          set({ isLaunching: false });
        }
      },

      setLauncherPath: async (path: string | null) => {
        try {
          await api.setBeamMPLauncherPath(path);
          await get().detectBeamMP();
        } catch (error) {
          const message = error instanceof Error ? error.message : "Failed to set launcher path";
          set({ error: message });
        }
      },

      toggleFavorite: (ip: string) => {
        const { favorites } = get();
        if (favorites.includes(ip)) {
          set({ favorites: favorites.filter((f) => f !== ip) });
        } else {
          set({ favorites: [...favorites, ip] });
        }
      },

      setMultiplayerMode: (enabled: boolean) => set({ multiplayerMode: enabled }),
      setSearchQuery: (query: string) => set({ searchQuery: query }),
      setSortBy: (sort) => set({ sortBy: sort }),
      setShowOfficial: (show) => set({ showOfficial: show }),
      setShowEmpty: (show) => set({ showEmpty: show }),
      clearError: () => set({ error: null }),
    }),
    {
      name: "beammp-storage",
      partialize: (state) => ({
        favorites: state.favorites,
        multiplayerMode: state.multiplayerMode,
        sortBy: state.sortBy,
        showOfficial: state.showOfficial,
        showEmpty: state.showEmpty,
      }),
    }
  )
);
