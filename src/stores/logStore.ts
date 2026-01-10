import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type { LogEntry, GameLogInfo } from "@/types";

interface LogStore {
  appLogs: LogEntry[];
  gameLogs: LogEntry[];
  gameLogInfo: GameLogInfo | null;
  isLoadingApp: boolean;
  isLoadingGame: boolean;
  activeTab: "app" | "game";

  // Actions
  setActiveTab: (tab: "app" | "game") => void;
  loadAppLogs: (limit?: number) => Promise<void>;
  loadGameLogs: (version: string, limit?: number) => Promise<void>;
  loadGameLogInfo: (version: string) => Promise<void>;
  addAppLog: (level: string, message: string, details?: string) => Promise<void>;
  clearAppLogs: () => Promise<void>;
  openGameLog: (version: string) => Promise<string>;
}

export const useLogStore = create<LogStore>((set, get) => ({
  appLogs: [],
  gameLogs: [],
  gameLogInfo: null,
  isLoadingApp: false,
  isLoadingGame: false,
  activeTab: "app",

  setActiveTab: (tab) => set({ activeTab: tab }),

  loadAppLogs: async (limit = 500) => {
    set({ isLoadingApp: true });
    try {
      const logs = await invoke<LogEntry[]>("get_app_logs", { limit });
      set({ appLogs: logs, isLoadingApp: false });
    } catch {
      set({ isLoadingApp: false });
    }
  },

  loadGameLogs: async (version, limit = 500) => {
    set({ isLoadingGame: true });
    try {
      const logs = await invoke<LogEntry[]>("get_game_logs", { version, limit });
      set({ gameLogs: logs, isLoadingGame: false });
    } catch {
      set({ isLoadingGame: false });
    }
  },

  loadGameLogInfo: async (version) => {
    try {
      const info = await invoke<GameLogInfo | null>("get_game_log_info", { version });
      set({ gameLogInfo: info });
    } catch {
      set({ gameLogInfo: null });
    }
  },

  addAppLog: async (level, message, details) => {
    try {
      const entry = await invoke<LogEntry>("add_app_log", { level, message, details });
      set({ appLogs: [entry, ...get().appLogs] });
    } catch {
      // Silent fail for logging
    }
  },

  clearAppLogs: async () => {
    await invoke("clear_app_logs");
    set({ appLogs: [] });
  },

  openGameLog: async (version) => {
    return await invoke<string>("open_game_log", { version });
  },
}));
