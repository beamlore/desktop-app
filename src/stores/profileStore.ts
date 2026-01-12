import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type { Profile, ProfilesData } from "@/types";

interface ProfileStore {
  profiles: Profile[];
  activeProfileId: string | null;
  isLoading: boolean;
  error: string | null;
  isSyncing: boolean;
  isLaunching: boolean;
  isGameRunning: boolean;

  // Actions
  loadProfiles: () => Promise<void>;
  createProfile: (name: string, icon?: string) => Promise<Profile>;
  updateProfile: (id: string, name?: string, icon?: string) => Promise<Profile>;
  deleteProfile: (id: string) => Promise<void>;
  setActiveProfile: (id: string) => Promise<void>;
  addModToProfile: (profileId: string, modId: string) => Promise<Profile>;
  removeModFromProfile: (profileId: string, modId: string) => Promise<Profile>;
  toggleModInProfile: (profileId: string, modId: string) => Promise<Profile>;
  syncToBeamNG: (profileId: string, version: string) => Promise<void>;
  launchBeamNG: (profileId: string, version: string) => Promise<void>;
  checkGameRunning: () => Promise<boolean>;
  exportProfile: (id: string, path: string, includeMods: boolean) => Promise<void>;
  importBeamloreFile: (path: string) => Promise<Profile>;
  getSyncDebugInfo: (profileId: string, version: string) => Promise<string>;
}

export const useProfileStore = create<ProfileStore>((set, get) => ({
  profiles: [],
  activeProfileId: null,
  isLoading: false,
  error: null,
  isSyncing: false,
  isLaunching: false,
  isGameRunning: false,

  loadProfiles: async () => {
    set({ isLoading: true, error: null });
    try {
      const data = await invoke<ProfilesData>("get_profiles");
      set({
        profiles: data.profiles,
        activeProfileId: data.activeProfileId,
        isLoading: false,
      });
    } catch (e) {
      set({ error: String(e), isLoading: false });
    }
  },

  createProfile: async (name, icon) => {
    const profile = await invoke<Profile>("create_profile", { name, icon });
    const profiles = [...get().profiles, profile];
    set({
      profiles,
      // If this is the first profile, it becomes active
      activeProfileId: profiles.length === 1 ? profile.id : get().activeProfileId
    });
    return profile;
  },

  updateProfile: async (id, name, icon) => {
    const profile = await invoke<Profile>("update_profile", { id, name, icon });
    set({
      profiles: get().profiles.map((p) => (p.id === id ? profile : p)),
    });
    return profile;
  },

  deleteProfile: async (id) => {
    await invoke("delete_profile", { id });
    const remaining = get().profiles.filter((p) => p.id !== id);
    set({
      profiles: remaining,
      activeProfileId: get().activeProfileId === id
        ? (remaining[0]?.id ?? null)
        : get().activeProfileId,
    });
  },

  setActiveProfile: async (id) => {
    await invoke("set_active_profile", { id });
    set({ activeProfileId: id });
  },

  addModToProfile: async (profileId, modId) => {
    const profile = await invoke<Profile>("add_mod_to_profile", { profileId, modId });
    set({
      profiles: get().profiles.map((p) => (p.id === profileId ? profile : p)),
    });
    return profile;
  },

  removeModFromProfile: async (profileId, modId) => {
    const profile = await invoke<Profile>("remove_mod_from_profile", { profileId, modId });
    set({
      profiles: get().profiles.map((p) => (p.id === profileId ? profile : p)),
    });
    return profile;
  },

  toggleModInProfile: async (profileId, modId) => {
    const profile = await invoke<Profile>("toggle_mod_in_profile", { profileId, modId });
    set({
      profiles: get().profiles.map((p) => (p.id === profileId ? profile : p)),
    });
    return profile;
  },

  syncToBeamNG: async (profileId, version) => {
    set({ isSyncing: true, error: null });
    try {
      await invoke("sync_profile_to_beamng", { profileId, version });
      // Reload to get updated last_played
      await get().loadProfiles();
    } catch (e) {
      set({ error: String(e) });
    } finally {
      set({ isSyncing: false });
    }
  },

  launchBeamNG: async (profileId, version) => {
    set({ isLaunching: true, error: null });
    const startTime = Date.now();
    const MIN_LAUNCH_ANIMATION = 3000; // Minimum 3 seconds of tachometer animation

    try {
      // Auto-install/update companion mod before launching
      try {
        const isInstalled = await invoke<boolean>("is_companion_mod_installed");
        const currentVersion = isInstalled ? await invoke<string | null>("get_companion_mod_version") : null;
        const expectedVersion = "1.0.8";

        if (!isInstalled || currentVersion !== expectedVersion) {
          await invoke("install_companion_mod");

          // Small delay to ensure file is fully written
          await new Promise(r => setTimeout(r, 500));

          const { message } = await import("@tauri-apps/plugin-dialog");
          await message(
            isInstalled
              ? `Companion mod updated to v${expectedVersion}.`
              : "Beamlore companion mod installed. It enables in-game toasts and map/vehicle info.",
            { title: "Companion Mod", kind: "info" }
          );
        }
      } catch (e) {
        const { message } = await import("@tauri-apps/plugin-dialog");
        await message(`Install error: ${e}`, { title: "Error", kind: "error" });
      }

      await invoke("launch_beamng", { profileId, version });
      set({ isGameRunning: true });
      // Reload to get updated last_played
      await get().loadProfiles();
    } catch (e) {
      set({ error: String(e) });
    } finally {
      // Ensure minimum animation time for the ignition feel
      const elapsed = Date.now() - startTime;
      if (elapsed < MIN_LAUNCH_ANIMATION) {
        await new Promise((r) => setTimeout(r, MIN_LAUNCH_ANIMATION - elapsed));
      }
      set({ isLaunching: false });
    }
  },

  checkGameRunning: async () => {
    try {
      const running = await invoke<boolean>("is_beamng_running");
      set({ isGameRunning: running });
      return running;
    } catch {
      return false;
    }
  },

  exportProfile: async (id, path, includeMods) => {
    await invoke("export_profile", { id, path, includeMods });
  },

  importBeamloreFile: async (path) => {
    const profile = await invoke<Profile>("import_beamlore_file", { path });
    set({ profiles: [...get().profiles, profile] });
    return profile;
  },

  getSyncDebugInfo: async (profileId, version) => {
    return await invoke<string>("get_sync_debug_info", { profileId, version });
  },
}));
