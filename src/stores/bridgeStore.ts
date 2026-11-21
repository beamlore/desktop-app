import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type { GameStatus, ToastCommand } from "@/types";

interface BridgeState {
  gameStatus: GameStatus | null;
  isConnected: boolean;
  companionModInstalled: boolean;
  companionModVersion: string | null;
  isPolling: boolean;
  isInstalling: boolean;
  error: string | null;

  startPolling: () => void;
  stopPolling: () => void;
  fetchStatus: () => Promise<void>;
  sendToast: (toast: ToastCommand) => Promise<void>;
  checkCompanionMod: () => Promise<void>;
  installCompanionMod: () => Promise<void>;
  uninstallCompanionMod: () => Promise<void>;
  ensureCompanionMod: () => Promise<void>;
}

let pollingInterval: ReturnType<typeof setInterval> | null = null;

export const useBridgeStore = create<BridgeState>((set, get) => ({
  gameStatus: null,
  isConnected: false,
  companionModInstalled: false,
  companionModVersion: null,
  isPolling: false,
  isInstalling: false,
  error: null,

  startPolling: () => {
    if (pollingInterval) return;

    set({ isPolling: true });
    get().fetchStatus();

    pollingInterval = setInterval(() => {
      get().fetchStatus();
    }, 1500);
  },

  stopPolling: () => {
    if (pollingInterval) {
      clearInterval(pollingInterval);
      pollingInterval = null;
    }
    set({ isPolling: false });
  },

  fetchStatus: async () => {
    try {
      const status = await invoke<GameStatus | null>("get_game_bridge_status");
      set({
        gameStatus: status,
        isConnected: status?.connected ?? false,
        error: null,
      });
    } catch {
      set({ gameStatus: null, isConnected: false });
    }
  },

  sendToast: async (toast) => {
    try {
      await invoke("send_game_toast", { toast });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to send toast";
      set({ error: message });
      throw error;
    }
  },

  checkCompanionMod: async () => {
    try {
      const installed = await invoke<boolean>("is_companion_mod_installed");
      let version: string | null = null;

      if (installed) {
        version = await invoke<string | null>("get_companion_mod_version");
      }

      set({
        companionModInstalled: installed,
        companionModVersion: version,
        error: null,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to check companion mod";
      set({ error: message });
    }
  },

  installCompanionMod: async () => {
    set({ isInstalling: true, error: null });
    try {
      await invoke("install_companion_mod");
      await get().checkCompanionMod();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to install companion mod";
      set({ error: message });
      throw error;
    } finally {
      set({ isInstalling: false });
    }
  },

  uninstallCompanionMod: async () => {
    set({ isInstalling: true, error: null });
    try {
      await invoke("uninstall_companion_mod");
      await get().checkCompanionMod();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to uninstall companion mod";
      set({ error: message });
      throw error;
    } finally {
      set({ isInstalling: false });
    }
  },

  ensureCompanionMod: async () => {
    await get().checkCompanionMod();
    const bundledVersion = await invoke<string>("get_bundled_companion_mod_version").catch(() => "1.0.12");
    if (!get().companionModInstalled || get().companionModVersion !== bundledVersion) {
      try {
        await get().installCompanionMod();
      } catch {}
    }
  },
}));
