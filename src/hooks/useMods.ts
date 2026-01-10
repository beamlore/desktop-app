import { useEffect, useMemo } from "react";
import { useModStore, useSettingsStore, useUIStore } from "@/stores";

export function useMods() {
  const { beamngInfo } = useSettingsStore();
  const { mods, isLoading, error, updatingMods, fetchMods, toggleMod, deleteMod } =
    useModStore();
  const { searchQuery, filterEnabled, filterType } = useUIStore();

  const activeVersion = beamngInfo?.activeVersion;

  useEffect(() => {
    if (activeVersion) {
      fetchMods(activeVersion);
    }
  }, [activeVersion, fetchMods]);

  // Apply filters
  const filteredMods = useMemo(() => {
    let result = mods;

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (mod) =>
          mod.name.toLowerCase().includes(query) ||
          mod.fileName.toLowerCase().includes(query)
      );
    }

    // Enabled/disabled filter
    if (filterEnabled === "enabled") {
      result = result.filter((mod) => mod.enabled);
    } else if (filterEnabled === "disabled") {
      result = result.filter((mod) => !mod.enabled);
    }

    // Type filter
    if (filterType) {
      result = result.filter((mod) => mod.modType === filterType);
    }

    return result;
  }, [mods, searchQuery, filterEnabled, filterType]);

  const isModUpdating = (modId: string) => updatingMods.has(modId);

  const enabledCount = mods.filter((m) => m.enabled).length;
  const disabledCount = mods.filter((m) => !m.enabled).length;

  return {
    mods: filteredMods,
    allMods: mods,
    isLoading,
    error,
    toggleMod,
    deleteMod,
    isModUpdating,
    enabledCount,
    disabledCount,
    totalCount: mods.length,
    filteredCount: filteredMods.length,
    refresh: () => activeVersion && fetchMods(activeVersion),
  };
}
