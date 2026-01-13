import { useEffect, useState, useRef } from "react";
import {
  Plus,
  Trash2,
  Upload,
  Download,
  Edit3,
  Check,
  X,
  Package,
  Bug,
  Zap,
  Wrench,
  ChevronDown,
} from "lucide-react";
import { useProfileStore, useLibraryStore } from "@/stores";
import { useBeamNG } from "@/hooks";
import { CarToggle, GearShifter } from "@/components/ui";
import { useIsland } from "@/components/layout";
import { save, open } from "@tauri-apps/plugin-dialog";
import { formatDate } from "@/lib/formatters";
import { motion, AnimatePresence } from "framer-motion";
import type { Profile, LibraryMod } from "@/types";

const PROFILE_ICONS = [
  "🏎️",
  "🚗",
  "🚙",
  "🏁",
  "🔧",
  "⚙️",
  "🎮",
  "🕹️",
  "🌙",
  "☀️",
  "⭐",
  "🔥",
  "💎",
  "🌊",
  "⚡",
  "🌟",
  "🎯",
  "🏆",
  "🎖️",
  "💀",
  "👑",
  "🤖",
  "👾",
  "🚀",
  "🐉",
  "🦅",
  "🦊",
  "🐺",
  "🦁",
  "💥",
  "✨",
  "🧡",
];

function IconPicker({
  selectedIcon,
  onSelect,
  onClose,
}: {
  selectedIcon: string | null;
  onSelect: (icon: string | null) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [onClose]);

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: -5 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -5 }}
      className="absolute top-full left-0 mt-2 p-3 metal-panel rounded-lg shadow-lg z-50 w-[260px]"
    >
      <p className="text-[9px] text-text-muted uppercase tracking-widest mb-2 font-bold">
        Select Badge
      </p>
      <div className="grid grid-cols-8 gap-1.5">
        {PROFILE_ICONS.map((icon) => (
          <button
            key={icon}
            onClick={() => {
              onSelect(icon);
              onClose();
            }}
            className={`w-7 h-7 rounded flex items-center justify-center text-base transition-all ${
              selectedIcon === icon
                ? "bg-accent-muted ring-1 ring-accent-500 scale-110"
                : "hover:bg-bg-elevated hover:scale-105"
            }`}
          >
            {icon}
          </button>
        ))}
      </div>
      {selectedIcon && (
        <button
          onClick={() => {
            onSelect(null);
            onClose();
          }}
          className="w-full mt-3 py-1.5 text-[10px] text-text-muted hover:text-error rounded bg-bg-base hover:bg-error-muted transition-colors uppercase tracking-wider font-medium"
        >
          Remove Badge
        </button>
      )}
    </motion.div>
  );
}

export function ProfilesPage() {
  const {
    profiles,
    activeProfileId,
    isLoading,
    loadProfiles,
    createProfile,
    updateProfile,
    deleteProfile,
    setActiveProfile,
    addModToProfile,
    removeModFromProfile,
    toggleModInProfile,
    exportProfile,
    importBeamloreFile,
    getSyncDebugInfo,
  } = useProfileStore();
  const { mods: libraryMods, loadLibrary } = useLibraryStore();
  const { activeVersion } = useBeamNG();
  const island = useIsland();

  const [selectedProfile, setSelectedProfile] = useState<string | null>(
    activeProfileId,
  );
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState("");
  const [newProfileIcon, setNewProfileIcon] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [editingName, setEditingName] = useState<string | null>(null);
  const [editNameValue, setEditNameValue] = useState("");
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [createIconPickerOpen, setCreateIconPickerOpen] = useState(false);
  const [debugInfo, setDebugInfo] = useState<string | null>(null);
  const [debugModalOpen, setDebugModalOpen] = useState(false);
  const [libraryExpanded, setLibraryExpanded] = useState(false);

  useEffect(() => {
    loadProfiles();
    loadLibrary();
  }, []);

  useEffect(() => {
    if (activeProfileId && !selectedProfile) {
      setSelectedProfile(activeProfileId);
    }
  }, [activeProfileId, selectedProfile]);

  const profile = selectedProfile
    ? profiles.find((p) => p.id === selectedProfile)
    : null;

  const handleCreate = async () => {
    if (!newProfileName.trim()) return;
    try {
      const newProfile = await createProfile(
        newProfileName.trim(),
        newProfileIcon || undefined,
      );
      setSelectedProfile(newProfile.id);
      setNewProfileName("");
      setNewProfileIcon(null);
      setCreateModalOpen(false);
      island.showNotification("success", "Garage bay created");
    } catch {
      island.showNotification("error", "Failed to create");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteProfile(id);
      if (selectedProfile === id) setSelectedProfile(null);
      setDeleteConfirm(null);
      island.showNotification("success", "Garage bay removed");
    } catch {
      island.showNotification("error", "Failed to delete");
    }
  };

  const handleRename = async (id: string) => {
    if (!editNameValue.trim()) {
      setEditingName(null);
      return;
    }
    try {
      await updateProfile(id, editNameValue.trim());
      setEditingName(null);
    } catch {
      island.showNotification("error", "Failed to rename");
    }
  };

  const handleUpdateIcon = async (icon: string | null) => {
    if (!profile) return;
    try {
      await updateProfile(profile.id, undefined, icon || undefined);
    } catch {
      island.showNotification("error", "Failed to update");
    }
  };

  const handleExport = async (p: Profile) => {
    try {
      const path = await save({
        defaultPath: `${p.name}.beamlore`,
        filters: [{ name: "Beamlore", extensions: ["beamlore"] }],
      });
      if (path) {
        await exportProfile(p.id, path, true);
        island.showNotification("success", "Exported");
      }
    } catch {
      island.showNotification("error", "Export failed");
    }
  };

  const handleImport = async () => {
    try {
      const path = await open({
        filters: [{ name: "Beamlore", extensions: ["beamlore"] }],
        multiple: false,
      });
      if (path) {
        const imported = await importBeamloreFile(path as string);
        setSelectedProfile(imported.id);
        await loadLibrary();
        island.showNotification("success", "Imported");
      }
    } catch {
      island.showNotification("error", "Import failed");
    }
  };

  const handleDebugSync = async () => {
    if (!profile || !activeVersion) return;
    try {
      const info = await getSyncDebugInfo(profile.id, activeVersion);
      setDebugInfo(info);
      setDebugModalOpen(true);
    } catch (e) {
      island.showNotification("error", String(e));
    }
  };

  const profileMods =
    (profile?.mods
      .map((pm) => {
        const libMod = libraryMods.find((m) => m.id === pm.modId);
        return libMod ? { ...libMod, enabled: pm.enabled } : null;
      })
      .filter(Boolean) as (LibraryMod & { enabled: boolean })[]) || [];

  const availableMods = libraryMods.filter(
    (m) => !profile?.mods.some((pm) => pm.modId === m.id),
  );

  return (
    <div className="flex h-full">
      <div className="w-[200px] flex flex-col border-r border-border-subtle bg-bg-base">
        <header className="px-4 py-3 border-b border-border-subtle">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-accent-500" strokeWidth={2} />
              <span className="text-[11px] font-bold text-text-primary uppercase tracking-wider">
                Garage
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={handleImport}
                className="p-1.5 rounded text-text-muted hover:text-accent-500 hover:bg-accent-muted transition-colors"
                title="Import"
              >
                <Upload className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
              <button
                onClick={() => setCreateModalOpen(true)}
                className="p-1.5 rounded text-text-muted hover:text-accent-500 hover:bg-accent-muted transition-colors"
                title="New Bay"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
            </div>
          </div>
          <div className="mt-2 text-[9px] text-text-muted mono">
            {profiles.length} BAYS CONFIGURED
          </div>
        </header>

        {profiles.length > 0 && profiles.length <= 6 && (
          <div className="px-4 py-3 border-b border-border-subtle flex justify-center">
            <GearShifter
              positions={profiles.slice(0, 6).map((p, i) => ({
                id: p.id,
                label: p.name,
                icon: p.icon || (i + 1).toString(),
              }))}
              selectedId={selectedProfile}
              onSelect={setSelectedProfile}
            />
          </div>
        )}

        <div className="flex-1 overflow-y-auto py-2">
          {isLoading ? (
            <div className="flex items-center justify-center h-full">
              <div className="w-5 h-5 border-2 border-accent-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : profiles.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full px-4 text-center">
              <div className="w-12 h-12 rounded-lg bg-bg-elevated border border-border-subtle flex items-center justify-center mb-3">
                <Zap className="w-6 h-6 text-text-muted" strokeWidth={1.5} />
              </div>
              <p className="text-[11px] text-text-tertiary">No garage bays</p>
              <button
                onClick={() => setCreateModalOpen(true)}
                className="text-[10px] text-accent-500 hover:text-accent-400 mt-1 font-medium"
              >
                Create your first
              </button>
            </div>
          ) : (
            <div className="px-2 space-y-1">
              <AnimatePresence>
                {profiles.map((p, index) => {
                  const enabledCount = p.mods.filter((m) => m.enabled).length;
                  const isActive = activeProfileId === p.id;
                  const isSelected = selectedProfile === p.id;

                  return (
                    <motion.button
                      key={p.id}
                      layout
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.03 }}
                      onClick={() => setSelectedProfile(p.id)}
                      className={`
                        w-full text-left rounded-lg transition-all duration-200
                        ${
                          isSelected
                            ? "bg-bg-elevated border border-accent-500/30"
                            : "hover:bg-bg-surface border border-transparent"
                        }
                      `}
                      style={{
                        boxShadow: isSelected
                          ? "inset 0 1px 0 rgba(255,255,255,0.05), 0 2px 8px rgba(0,0,0,0.3)"
                          : "none",
                      }}
                    >
                      <div className="p-3">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`
                              w-9 h-9 rounded-md flex items-center justify-center text-sm shrink-0
                              ${
                                isActive
                                  ? "bg-accent-500/20 border border-accent-500/50 text-accent-400"
                                  : "bg-bg-base border border-border-subtle text-text-secondary"
                              }
                            `}
                            style={{
                              boxShadow: isActive
                                ? "0 0 12px rgba(249, 115, 22, 0.3), inset 0 1px 0 rgba(255,255,255,0.1)"
                                : "inset 0 2px 4px rgba(0,0,0,0.3)",
                            }}
                          >
                            {p.icon || p.name[0]?.toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p
                                className={`text-[12px] font-semibold truncate ${isSelected ? "text-text-primary" : "text-text-secondary"}`}
                              >
                                {p.name}
                              </p>
                              {isActive && (
                                <div
                                  className="w-1.5 h-1.5 rounded-full bg-success shrink-0"
                                  style={{
                                    boxShadow: "0 0 6px rgba(34, 197, 94, 0.6)",
                                  }}
                                />
                              )}
                            </div>
                            <p className="text-[9px] text-text-muted uppercase tracking-wider mt-0.5">
                              {enabledCount} of {p.mods.length} parts
                            </p>
                          </div>
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 flex flex-col bg-bg-surface overflow-hidden">
        {!profile ? (
          <div className="flex items-center justify-center h-full carbon-fiber">
            <div className="text-center metal-panel rounded-lg p-8">
              <Package
                className="w-10 h-10 text-text-muted mx-auto mb-3"
                strokeWidth={1.5}
              />
              <p className="text-[14px] text-text-tertiary font-medium">
                Select a garage bay
              </p>
              <p className="text-[11px] text-text-muted mt-1">
                or create a new one
              </p>
            </div>
          </div>
        ) : (
          <>
            <header className="flex items-center justify-between px-5 py-4 border-b border-border-subtle bg-bg-base/50 pt-10">
              <div className="flex items-center gap-4">
                <div className="relative">
                  <button
                    onClick={() => setIconPickerOpen(!iconPickerOpen)}
                    className="w-14 h-14 rounded-lg flex items-center justify-center text-2xl transition-all duration-200 hover:scale-105"
                    style={{
                      background:
                        "linear-gradient(180deg, #2a2a2a 0%, #1a1a1a 100%)",
                      boxShadow:
                        "inset 0 2px 4px rgba(255,255,255,0.05), inset 0 -2px 4px rgba(0,0,0,0.3), 0 4px 12px rgba(0,0,0,0.4)",
                      border: "1px solid #3a3a3a",
                    }}
                  >
                    {profile.icon || profile.name[0]?.toUpperCase()}
                  </button>
                  <AnimatePresence>
                    {iconPickerOpen && (
                      <IconPicker
                        selectedIcon={profile.icon}
                        onSelect={handleUpdateIcon}
                        onClose={() => setIconPickerOpen(false)}
                      />
                    )}
                  </AnimatePresence>
                </div>
                <div>
                  {editingName === profile.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editNameValue}
                        onChange={(e) => setEditNameValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleRename(profile.id);
                          if (e.key === "Escape") setEditingName(null);
                        }}
                        autoFocus
                        className="h-8 px-3 rounded-md text-[14px] text-text-primary focus:outline-none w-[180px]"
                        style={{
                          background: "linear-gradient(180deg, #0a0a0b 0%, #111213 100%)",
                          boxShadow: "inset 0 2px 4px rgba(0,0,0,0.4), 0 0 0 1px rgba(249,115,22,0.5)",
                          border: "1px solid rgba(249,115,22,0.3)",
                        }}
                      />
                      <button
                        onClick={() => handleRename(profile.id)}
                        className="p-1.5 text-success hover:bg-success-muted rounded-md"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setEditingName(null)}
                        className="p-1.5 text-text-muted hover:bg-bg-elevated rounded-md"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <h2 className="text-[18px] font-bold text-text-primary tracking-tight">
                        {profile.name}
                      </h2>
                      <button
                        onClick={() => {
                          setEditingName(profile.id);
                          setEditNameValue(profile.name);
                        }}
                        className="p-1.5 rounded-md text-text-muted hover:text-text-tertiary hover:bg-bg-elevated transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {activeProfileId === profile.id && (
                        <span className="px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-widest bg-success/20 text-success border border-success/30">
                          Active Bay
                        </span>
                      )}
                    </div>
                  )}
                  <p className="text-[10px] text-text-muted mt-1 mono uppercase tracking-wider">
                    Created {formatDate(profile.createdAt)}
                    {profile.lastPlayed &&
                      ` · Last used ${formatDate(profile.lastPlayed)}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {activeProfileId !== profile.id && (
                  <button
                    onClick={() => setActiveProfile(profile.id)}
                    className="px-4 py-2 rounded-md text-[11px] font-bold uppercase tracking-wider transition-all duration-200 press-effect"
                    style={{
                      background:
                        "linear-gradient(180deg, #f97316 0%, #c2410c 100%)",
                      boxShadow:
                        "0 0 15px rgba(249, 115, 22, 0.3), inset 0 1px 0 rgba(255,255,255,0.2)",
                      color: "white",
                    }}
                  >
                    Activate
                  </button>
                )}
                <button
                  onClick={handleDebugSync}
                  className="p-2 rounded-md text-text-muted hover:text-text-tertiary hover:bg-bg-elevated transition-colors"
                  title="Debug sync"
                >
                  <Bug className="w-4 h-4" strokeWidth={1.5} />
                </button>
                <button
                  onClick={() => handleExport(profile)}
                  className="p-2 rounded-md text-text-muted hover:text-text-tertiary hover:bg-bg-elevated transition-colors"
                  title="Export"
                >
                  <Download className="w-4 h-4" strokeWidth={1.5} />
                </button>
                <button
                  onClick={() => setDeleteConfirm(profile.id)}
                  className="p-2 rounded-md text-text-muted hover:text-error hover:bg-error-muted transition-colors"
                  title="Delete"
                >
                  <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
            </header>

            <div className="flex-1 overflow-y-auto">
              <div className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded bg-accent-muted flex items-center justify-center">
                      <Wrench
                        className="w-3.5 h-3.5 text-accent-500"
                        strokeWidth={2}
                      />
                    </div>
                    <h3 className="text-[12px] font-bold text-text-primary uppercase tracking-wider">
                      Installed Parts
                    </h3>
                  </div>
                  <span className="text-[10px] text-accent-500 font-bold mono">
                    {profileMods.filter((m) => m.enabled).length}/
                    {profileMods.length} ACTIVE
                  </span>
                </div>

                {profileMods.length === 0 ? (
                  <div className="text-center py-10 rounded-lg border border-dashed border-border-default bg-bg-base/30">
                    <div className="w-12 h-12 rounded-lg bg-bg-elevated border border-border-subtle flex items-center justify-center mx-auto mb-3">
                      <Package
                        className="w-6 h-6 text-text-muted"
                        strokeWidth={1.5}
                      />
                    </div>
                    <p className="text-[12px] text-text-tertiary font-medium">
                      No parts installed
                    </p>
                    <p className="text-[10px] text-text-muted mt-1">
                      Add parts from the catalog below
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-2">
                    <AnimatePresence>
                      {profileMods.map((mod) => (
                        <motion.div
                          key={mod.id}
                          layout
                          initial={{ opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, x: -20 }}
                          className="group metal-panel rounded-lg p-3 hover:border-border-default transition-all duration-200"
                        >
                          <div className="flex items-center gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <p
                                  className={`text-[13px] font-semibold truncate ${mod.enabled ? "text-text-primary" : "text-text-tertiary line-through"}`}
                                >
                                  {mod.name}
                                </p>
                                {mod.enabled && (
                                  <div
                                    className="w-1.5 h-1.5 rounded-full bg-success shrink-0"
                                    style={{
                                      boxShadow:
                                        "0 0 6px rgba(34, 197, 94, 0.6)",
                                    }}
                                  />
                                )}
                              </div>
                              <p className="text-[9px] text-text-muted truncate mono uppercase tracking-wider mt-0.5">
                                {mod.fileName}
                              </p>
                            </div>
                            <CarToggle
                              checked={mod.enabled}
                              onChange={() =>
                                toggleModInProfile(profile.id, mod.id)
                              }
                              size="sm"
                            />
                            <button
                              onClick={() =>
                                removeModFromProfile(profile.id, mod.id)
                              }
                              className="p-1.5 rounded text-text-muted opacity-0 group-hover:opacity-100 hover:text-error hover:bg-error-muted transition-all"
                              title="Remove"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </div>

              <div className="border-t border-border-subtle">
                <button
                  onClick={() => setLibraryExpanded(!libraryExpanded)}
                  className="w-full px-5 py-3 flex items-center justify-between hover:bg-bg-base/50 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded bg-dash-muted flex items-center justify-center">
                      <Package
                        className="w-3.5 h-3.5 text-dash-500"
                        strokeWidth={2}
                      />
                    </div>
                    <h3 className="text-[12px] font-bold text-text-primary uppercase tracking-wider">
                      Parts Catalog
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-dash-500 font-bold mono">
                      {availableMods.length} AVAILABLE
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-text-muted transition-transform ${libraryExpanded ? "rotate-180" : ""}`}
                    />
                  </div>
                </button>

                <AnimatePresence>
                  {libraryExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="px-5 pb-5">
                        {availableMods.length === 0 ? (
                          <p className="text-[11px] text-text-muted text-center py-6">
                            {libraryMods.length === 0
                              ? "Library empty"
                              : "All parts installed"}
                          </p>
                        ) : (
                          <div className="grid gap-1.5">
                            {availableMods.map((mod) => (
                              <div
                                key={mod.id}
                                className="group flex items-center gap-3 px-3 py-2.5 rounded-md transition-all"
                                style={{
                                  background: "linear-gradient(180deg, #111213 0%, #0d0e0f 100%)",
                                  boxShadow: "inset 0 1px 2px rgba(0,0,0,0.3), 0 1px 0 rgba(255,255,255,0.02)",
                                  border: "1px solid rgba(255,255,255,0.04)",
                                }}
                              >
                                <div className="flex-1 min-w-0">
                                  <p className="text-[12px] font-medium text-text-secondary truncate">
                                    {mod.name}
                                  </p>
                                  <p className="text-[9px] text-text-muted truncate mono uppercase tracking-wider">
                                    {mod.fileName}
                                  </p>
                                </div>
                                <button
                                  onClick={() =>
                                    addModToProfile(profile.id, mod.id)
                                  }
                                  className="px-3 py-1.5 rounded-md text-[9px] font-bold uppercase tracking-wider text-dash-400 transition-all"
                                  style={{
                                    background: "linear-gradient(180deg, rgba(59,130,246,0.15) 0%, rgba(37,99,235,0.1) 100%)",
                                    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)",
                                    border: "1px solid rgba(59,130,246,0.25)",
                                  }}
                                >
                                  Install
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </>
        )}
      </div>

      <AnimatePresence>
        {createModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50"
            onClick={() => setCreateModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="metal-panel rounded-lg p-6 w-[380px] shadow-2xl"
            >
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-lg bg-accent-muted flex items-center justify-center">
                  <Wrench className="w-5 h-5 text-accent-500" />
                </div>
                <div>
                  <h3 className="text-[16px] font-bold text-text-primary">
                    New Garage Bay
                  </h3>
                  <p className="text-[11px] text-text-muted">
                    Configure your build setup
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 mb-5">
                <div className="relative">
                  <button
                    onClick={() =>
                      setCreateIconPickerOpen(!createIconPickerOpen)
                    }
                    className="w-14 h-14 rounded-lg flex items-center justify-center text-xl transition-all duration-200 hover:scale-105"
                    style={{
                      background:
                        "linear-gradient(180deg, #2a2a2a 0%, #1a1a1a 100%)",
                      boxShadow:
                        "inset 0 2px 4px rgba(255,255,255,0.05), inset 0 -2px 4px rgba(0,0,0,0.3), 0 4px 12px rgba(0,0,0,0.4)",
                      border: "1px solid #3a3a3a",
                    }}
                  >
                    {newProfileIcon || newProfileName[0]?.toUpperCase() || "?"}
                  </button>
                  <AnimatePresence>
                    {createIconPickerOpen && (
                      <IconPicker
                        selectedIcon={newProfileIcon}
                        onSelect={setNewProfileIcon}
                        onClose={() => setCreateIconPickerOpen(false)}
                      />
                    )}
                  </AnimatePresence>
                </div>
                <input
                  type="text"
                  placeholder="Bay name"
                  value={newProfileName}
                  onChange={(e) => setNewProfileName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleCreate()}
                  autoFocus
                  className="flex-1 h-14 px-4 rounded-lg text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none transition-colors"
                  style={{
                    background: "linear-gradient(180deg, #0a0a0b 0%, #111213 100%)",
                    boxShadow: "inset 0 2px 4px rgba(0,0,0,0.4), 0 1px 0 rgba(255,255,255,0.03)",
                    border: "1px solid rgba(255,255,255,0.06)",
                  }}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => {
                    setCreateModalOpen(false);
                    setNewProfileName("");
                    setNewProfileIcon(null);
                  }}
                  className="px-4 py-2 rounded-md text-[12px] font-semibold text-text-secondary hover:text-text-primary bg-bg-elevated hover:bg-bg-muted transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreate}
                  disabled={!newProfileName.trim()}
                  className="px-4 py-2 rounded-md text-[12px] font-bold uppercase tracking-wider text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all press-effect"
                  style={{
                    background: !newProfileName.trim()
                      ? "#3a3a3a"
                      : "linear-gradient(180deg, #f97316 0%, #c2410c 100%)",
                    boxShadow: newProfileName.trim()
                      ? "0 0 15px rgba(249, 115, 22, 0.3), inset 0 1px 0 rgba(255,255,255,0.2)"
                      : "none",
                  }}
                >
                  Create Bay
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {deleteConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50"
            onClick={() => setDeleteConfirm(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="metal-panel rounded-lg p-6 w-[380px] shadow-2xl"
            >
              <div className="flex items-start gap-3 mb-5">
                <div className="w-10 h-10 rounded-lg bg-error-muted flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5 text-error" />
                </div>
                <div>
                  <h3 className="text-[16px] font-bold text-text-primary">
                    Remove Garage Bay
                  </h3>
                  <p className="text-[11px] text-text-muted mt-0.5">
                    Parts will remain in your library
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setDeleteConfirm(null)}
                  className="px-4 py-2 rounded-md text-[12px] font-semibold text-text-secondary hover:text-text-primary bg-bg-elevated hover:bg-bg-muted transition-colors"
                >
                  Keep
                </button>
                <button
                  onClick={() => handleDelete(deleteConfirm)}
                  className="px-4 py-2 rounded-md text-[12px] font-bold uppercase tracking-wider text-white bg-error hover:bg-red-600 transition-colors press-effect"
                >
                  Remove
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {debugModalOpen && debugInfo && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50"
            onClick={() => setDebugModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="metal-panel rounded-lg p-5 w-[560px] max-h-[70vh] shadow-2xl flex flex-col"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Bug className="w-4 h-4 text-text-tertiary" />
                  <h3 className="text-[14px] font-bold text-text-primary">
                    Sync Diagnostics
                  </h3>
                </div>
                <button
                  onClick={() => setDebugModalOpen(false)}
                  className="p-1.5 rounded text-text-muted hover:text-text-tertiary hover:bg-bg-elevated"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-auto inset-panel rounded-lg p-4">
                <pre className="text-[10px] text-text-secondary mono whitespace-pre-wrap leading-relaxed">
                  {debugInfo}
                </pre>
              </div>
              <p className="text-[9px] text-text-muted mt-3 uppercase tracking-wider">
                Parts sync when game launches
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
