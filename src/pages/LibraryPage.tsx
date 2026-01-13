import {
  Search,
  X,
  Trash2,
  FolderOpen,
  Car,
  Map,
  Layout,
  Layers,
  HelpCircle,
  Package,
  Grid3X3,
  List,
  Plus,
  Cloud,
  HardDrive,
} from "lucide-react";
import { useLibraryStore, useUIStore } from "@/stores";
import { useEffect, useState } from "react";
import { formatFileSize, formatDate } from "@/lib/formatters";
import { motion, AnimatePresence } from "framer-motion";
import { TireCompoundBadge, modTypeToCompound } from "@/components/ui";
import type { LibraryMod, ModType } from "@/types";

const modTypeConfig: Record<
  ModType,
  { icon: typeof Car; label: string; color: string; bg: string; border: string }
> = {
  vehicle: {
    icon: Car,
    label: "Vehicle",
    color: "text-dash-400",
    bg: "bg-dash-muted",
    border: "border-dash-500/30",
  },
  map: {
    icon: Map,
    label: "Map",
    color: "text-success",
    bg: "bg-success-muted",
    border: "border-success/30",
  },
  ui: {
    icon: Layout,
    label: "UI",
    color: "text-violet-400",
    bg: "bg-violet-500/15",
    border: "border-violet-500/30",
  },
  sound: {
    icon: Layers,
    label: "Sound",
    color: "text-amber-400",
    bg: "bg-amber-500/15",
    border: "border-amber-500/30",
  },
  mixed: {
    icon: Layers,
    label: "Mixed",
    color: "text-accent-400",
    bg: "bg-accent-muted",
    border: "border-accent-500/30",
  },
  unknown: {
    icon: HelpCircle,
    label: "Other",
    color: "text-text-tertiary",
    bg: "bg-bg-elevated",
    border: "border-border-subtle",
  },
};

function PartCard({
  mod,
  onDelete,
  viewMode,
}: {
  mod: LibraryMod;
  onDelete: () => void;
  viewMode: "grid" | "list";
}) {
  const typeConfig = modTypeConfig[mod.modType];

  if (viewMode === "grid") {
    return (
      <motion.div
        layout
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="group relative metal-panel rounded-lg overflow-hidden hover:border-border-default transition-all duration-200"
      >
        <div className="px-3 py-1.5 bg-bg-base/50 border-b border-border-subtle flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="part-number">
              {mod.id.slice(0, 8).toUpperCase()}
            </span>
            {mod.source === "registry" ? (
              <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-accent-muted text-accent-500" title="Downloaded from Beamlore">
                <Cloud className="w-3 h-3" strokeWidth={2} />
              </span>
            ) : (
              <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-bg-elevated text-text-muted" title="Local import">
                <HardDrive className="w-3 h-3" strokeWidth={2} />
              </span>
            )}
          </div>
          <TireCompoundBadge
            compound={modTypeToCompound(mod.modType)}
            label={typeConfig.label}
            size="xs"
          />
        </div>

        <div className="p-4">
          <h3 className="text-[13px] font-semibold text-text-primary truncate mb-1">
            {mod.name}
          </h3>
          <p className="text-[9px] text-text-muted truncate mono uppercase tracking-wider mb-4">
            {mod.fileName}
          </p>

          <div className="flex items-center justify-between">
            <div>
              <p className="spec-label">Size</p>
              <p className="text-[12px] text-text-secondary font-medium mono">
                {formatFileSize(mod.size)}
              </p>
            </div>
            <div className="text-right">
              <p className="spec-label">Added</p>
              <p className="text-[12px] text-text-secondary font-medium">
                {formatDate(mod.dateAdded)}
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={onDelete}
          className="absolute top-2 right-2 p-1.5 rounded-md text-text-muted opacity-0 group-hover:opacity-100 hover:text-error hover:bg-error-muted transition-all duration-150"
        >
          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
        </button>
      </motion.div>
    );
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 10 }}
      className="group flex items-center gap-4 px-5 py-3 border-b border-border-subtle hover:bg-bg-base/30 transition-colors duration-150"
    >
      <div className="shrink-0">
        <TireCompoundBadge
          compound={modTypeToCompound(mod.modType)}
          size="md"
          showLabel={false}
        />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-[13px] font-semibold text-text-primary truncate">
            {mod.name}
          </p>
          <span className="text-[9px] font-bold text-text-muted uppercase tracking-wider">
            {typeConfig.label}
          </span>
          {mod.source === "registry" ? (
            <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-accent-muted text-accent-500" title="Downloaded from Beamlore">
              <Cloud className="w-3 h-3" strokeWidth={2} />
            </span>
          ) : (
            <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-bg-elevated text-text-muted" title="Local import">
              <HardDrive className="w-3 h-3" strokeWidth={2} />
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <p className="text-[9px] text-text-muted truncate mono uppercase tracking-wider">
            {mod.fileName}
          </p>
          <span className="text-text-muted">·</span>
          <p className="text-[9px] text-text-muted mono">
            {mod.id.slice(0, 8).toUpperCase()}
          </p>
        </div>
      </div>

      <div className="text-right shrink-0">
        <p className="text-[12px] text-text-secondary font-medium mono">
          {formatFileSize(mod.size)}
        </p>
        <p className="text-[10px] text-text-muted">
          {formatDate(mod.dateAdded)}
        </p>
      </div>

      <button
        onClick={onDelete}
        className="p-2 rounded-md text-text-muted opacity-0 group-hover:opacity-100 hover:text-error hover:bg-error-muted transition-all duration-150"
      >
        <Trash2 className="w-4 h-4" strokeWidth={1.5} />
      </button>
    </motion.div>
  );
}

export function LibraryPage() {
  const { mods, isLoading, loadLibrary, deleteMod, openLibraryFolder } =
    useLibraryStore();
  const { searchQuery, filterType, setSearchQuery, setFilterType } =
    useUIStore();

  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  useEffect(() => {
    loadLibrary();
  }, []);

  const filteredMods = mods.filter((mod) => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      if (
        !mod.name.toLowerCase().includes(q) &&
        !mod.fileName.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    if (filterType && mod.modType !== filterType) {
      return false;
    }
    return true;
  });

  const handleDelete = async (modId: string) => {
    await deleteMod(modId);
    setDeleteConfirm(null);
  };

  const modToDelete = mods.find((m) => m.id === deleteConfirm);

  const typeCounts = mods.reduce(
    (acc, mod) => {
      acc[mod.modType] = (acc[mod.modType] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  return (
    <div className="flex flex-col h-full">
      <header className="px-5 py-4 border-b border-border-subtle bg-bg-base/50 pt-10">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-dash-muted flex items-center justify-center">
              <Package className="w-4 h-4 text-dash-500" strokeWidth={2} />
            </div>
            <div>
              <h1 className="text-[15px] font-bold text-text-primary tracking-tight">
                Parts Catalog
              </h1>
              <p className="text-[10px] text-text-muted mono uppercase tracking-wider">
                {mods.length} PARTS IN INVENTORY
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div
              className="flex items-center p-0.5 rounded-md"
              style={{
                background: "linear-gradient(180deg, #1a1a1a 0%, #0d0d0d 100%)",
                boxShadow:
                  "inset 0 2px 4px rgba(0,0,0,0.5), 0 1px 0 rgba(255,255,255,0.05)",
                border: "1px solid #333",
              }}
            >
              <button
                onClick={() => setViewMode("grid")}
                className="p-2 rounded-sm transition-all duration-150"
                style={{
                  background: viewMode === "grid"
                    ? "linear-gradient(180deg, #f97316 0%, #c2410c 100%)"
                    : "transparent",
                  boxShadow: viewMode === "grid"
                    ? "0 0 8px rgba(249,115,22,0.3), inset 0 1px 0 rgba(255,255,255,0.2)"
                    : "none",
                }}
              >
                <Grid3X3 className={`w-3.5 h-3.5 ${viewMode === "grid" ? "text-white" : "text-text-muted"}`} strokeWidth={2} />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className="p-2 rounded-sm transition-all duration-150"
                style={{
                  background: viewMode === "list"
                    ? "linear-gradient(180deg, #f97316 0%, #c2410c 100%)"
                    : "transparent",
                  boxShadow: viewMode === "list"
                    ? "0 0 8px rgba(249,115,22,0.3), inset 0 1px 0 rgba(255,255,255,0.2)"
                    : "none",
                }}
              >
                <List className={`w-3.5 h-3.5 ${viewMode === "list" ? "text-white" : "text-text-muted"}`} strokeWidth={2} />
              </button>
            </div>

            <button
              onClick={() => openLibraryFolder()}
              className="p-2 rounded-md text-text-muted hover:text-text-tertiary hover:bg-bg-elevated transition-colors duration-150"
              title="Open folder"
            >
              <FolderOpen className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted"
              strokeWidth={2}
            />
            <input
              type="text"
              placeholder="Search parts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-9 pl-10 pr-3 rounded-lg text-[12px] text-text-primary placeholder:text-text-muted focus:outline-none transition-colors duration-150"
              style={{
                background: "linear-gradient(180deg, #0a0a0b 0%, #111213 100%)",
                boxShadow: "inset 0 2px 4px rgba(0,0,0,0.4), 0 1px 0 rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.06)",
              }}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-tertiary"
              >
                <X className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setFilterType(null)}
              className={`px-2.5 py-1.5 rounded-md text-[10px] font-semibold uppercase tracking-wider transition-all ${
                !filterType ? "text-accent-400" : "text-text-muted"
              }`}
              style={{
                background: !filterType
                  ? "linear-gradient(180deg, rgba(249,115,22,0.2) 0%, rgba(194,65,12,0.15) 100%)"
                  : "linear-gradient(180deg, #1a1a1a 0%, #0d0d0d 100%)",
                boxShadow: !filterType
                  ? "0 0 8px rgba(249,115,22,0.2), inset 0 1px 0 rgba(255,255,255,0.1)"
                  : "inset 0 1px 2px rgba(0,0,0,0.3), 0 1px 0 rgba(255,255,255,0.03)",
                border: !filterType ? "1px solid rgba(249,115,22,0.3)" : "1px solid #333",
              }}
            >
              All
            </button>
            {(["vehicle", "map", "ui", "mixed", "unknown"] as ModType[]).map(
              (type) => {
                const config = modTypeConfig[type];
                const count = typeCounts[type] || 0;
                if (count === 0) return null;
                const isActive = filterType === type;
                return (
                  <button
                    key={type}
                    onClick={() =>
                      setFilterType(filterType === type ? null : type)
                    }
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[10px] font-semibold uppercase tracking-wider transition-all ${
                      isActive ? config.color : "text-text-muted"
                    }`}
                    style={{
                      background: isActive
                        ? "linear-gradient(180deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.03) 100%)"
                        : "linear-gradient(180deg, #1a1a1a 0%, #0d0d0d 100%)",
                      boxShadow: isActive
                        ? "inset 0 1px 0 rgba(255,255,255,0.1), 0 1px 0 rgba(255,255,255,0.03)"
                        : "inset 0 1px 2px rgba(0,0,0,0.3), 0 1px 0 rgba(255,255,255,0.03)",
                      border: isActive ? `1px solid currentColor` : "1px solid #333",
                    }}
                  >
                    <config.icon className="w-3 h-3" strokeWidth={2} />
                    {count}
                  </button>
                );
              },
            )}
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="w-6 h-6 border-2 border-accent-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : mods.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full carbon-fiber">
            <div className="metal-panel rounded-lg p-10 text-center">
              <div className="w-16 h-16 rounded-xl bg-bg-base border border-border-subtle flex items-center justify-center mx-auto mb-4 shadow-inner">
                <Package
                  className="w-8 h-8 text-text-muted"
                  strokeWidth={1.5}
                />
              </div>
              <p className="text-[15px] text-text-primary font-bold">
                Inventory Empty
              </p>
              <p className="text-[12px] text-text-muted mt-2 max-w-xs">
                Drag and drop mod files to add them to your catalog
              </p>
              <button className="mt-5 flex items-center gap-2 px-4 py-2.5 rounded-md text-[11px] font-bold uppercase tracking-wider text-accent-500 bg-accent-muted hover:bg-accent-500/20 transition-colors duration-150 press-effect mx-auto">
                <Plus className="w-4 h-4" strokeWidth={2} />
                Import Parts
              </button>
            </div>
          </div>
        ) : filteredMods.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full">
            <Search
              className="w-10 h-10 text-text-muted mb-4"
              strokeWidth={1.5}
            />
            <p className="text-[14px] text-text-tertiary font-medium">
              No matching parts
            </p>
            <p className="text-[11px] text-text-muted mt-1">
              Try a different search term
            </p>
          </div>
        ) : viewMode === "grid" ? (
          <div className="p-5 grid grid-cols-3 gap-4">
            <AnimatePresence mode="popLayout">
              {filteredMods.map((mod) => (
                <PartCard
                  key={mod.id}
                  mod={mod}
                  viewMode="grid"
                  onDelete={() => setDeleteConfirm(mod.id)}
                />
              ))}
            </AnimatePresence>
          </div>
        ) : (
          <AnimatePresence mode="popLayout">
            {filteredMods.map((mod) => (
              <PartCard
                key={mod.id}
                mod={mod}
                viewMode="list"
                onDelete={() => setDeleteConfirm(mod.id)}
              />
            ))}
          </AnimatePresence>
        )}
      </div>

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
              className="metal-panel rounded-lg p-6 w-[400px] shadow-2xl"
            >
              <div className="flex items-start gap-3 mb-5">
                <div className="w-10 h-10 rounded-lg bg-error-muted flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5 text-error" strokeWidth={1.5} />
                </div>
                <div>
                  <h3 className="text-[16px] font-bold text-text-primary">
                    Remove Part
                  </h3>
                  <p className="text-[11px] text-text-muted mt-0.5">
                    This will permanently delete the file from disk
                  </p>
                </div>
              </div>

              {modToDelete && (
                <div className="inset-panel rounded-lg p-4 mb-5">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-lg flex items-center justify-center ${modTypeConfig[modToDelete.modType].bg} ${modTypeConfig[modToDelete.modType].border} border`}
                    >
                      {(() => {
                        const Icon = modTypeConfig[modToDelete.modType].icon;
                        return (
                          <Icon
                            className={`w-5 h-5 ${modTypeConfig[modToDelete.modType].color}`}
                            strokeWidth={1.5}
                          />
                        );
                      })()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold text-text-primary truncate">
                        {modToDelete.name}
                      </p>
                      <p className="text-[9px] text-text-muted truncate mono uppercase tracking-wider">
                        {modToDelete.fileName}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setDeleteConfirm(null)}
                  className="px-4 py-2 rounded-md text-[12px] font-semibold text-text-secondary hover:text-text-primary bg-bg-elevated hover:bg-bg-muted transition-colors duration-150"
                >
                  Keep
                </button>
                <button
                  onClick={() => handleDelete(deleteConfirm)}
                  className="px-4 py-2 rounded-md text-[12px] font-bold uppercase tracking-wider text-white bg-error hover:bg-red-600 transition-colors duration-150 press-effect"
                >
                  Remove
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
