import {
  Search,
  X,
  Download,
  Heart,
  Car,
  Map,
  Layout,
  Layers,
  HelpCircle,
  Compass,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  User,
  Calendar,
  FileArchive,
  Loader2,
} from "lucide-react";
import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { TireCompoundBadge, modTypeToCompound } from "@/components/ui";
import { modsApi, type Mod, type ModDetail, type Tag } from "@/lib/api";
import { formatFileSize, formatDate } from "@/lib/formatters";
import { invoke } from "@tauri-apps/api/core";
import { useLibraryStore } from "@/stores";

type ModType = "vehicle" | "map" | "ui" | "sound" | "mixed" | "unknown";
type SortOption = "newest" | "popular" | "downloads" | "updated";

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

const sortOptions: { value: SortOption; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "popular", label: "Popular" },
  { value: "downloads", label: "Most Downloads" },
  { value: "updated", label: "Recently Updated" },
];

function ModCard({
  mod,
  onClick,
}: {
  mod: Mod;
  onClick: () => void;
}) {
  const typeConfig = modTypeConfig[mod.modType];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      onClick={onClick}
      className="group relative metal-panel rounded-lg overflow-hidden hover:border-border-default transition-all duration-200 cursor-pointer"
    >
      <div className="aspect-video bg-bg-base border-b border-border-subtle overflow-hidden">
        {mod.thumbnailUrl ? (
          <img
            src={mod.thumbnailUrl}
            alt={mod.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <typeConfig.icon className="w-8 h-8 text-text-muted" strokeWidth={1.5} />
          </div>
        )}
      </div>

      <div className="p-3">
        <div className="flex items-center justify-between mb-2">
          <TireCompoundBadge
            compound={modTypeToCompound(mod.modType)}
            label={typeConfig.label}
            size="xs"
          />
          <div className="flex items-center gap-2 text-[10px] text-text-muted">
            <span className="flex items-center gap-1">
              <Download className="w-3 h-3" />
              {formatNumber(mod.downloadCount)}
            </span>
            <span className="flex items-center gap-1">
              <Heart className="w-3 h-3" />
              {formatNumber(mod.favoriteCount)}
            </span>
          </div>
        </div>

        <h3 className="text-[13px] font-semibold text-text-primary truncate">
          {mod.name}
        </h3>
        <p className="text-[10px] text-text-muted truncate mt-0.5">
          by {mod.authorName}
        </p>
        <p className="text-[11px] text-text-tertiary line-clamp-2 mt-2">
          {mod.shortDescription}
        </p>
      </div>
    </motion.div>
  );
}

function formatNumber(num: number): string {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return num.toString();
}

export function ExplorePage() {
  const { loadLibrary } = useLibraryStore();

  const [mods, setMods] = useState<Mod[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<ModType | null>(null);
  const [filterTag, setFilterTag] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [page, setPage] = useState(0);
  const limit = 12;

  // Selected mod for detail view
  const [selectedMod, setSelectedMod] = useState<ModDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [installing, setInstalling] = useState(false);

  const fetchMods = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await modsApi.list({
        search: searchQuery || undefined,
        modType: filterType || undefined,
        tag: filterTag || undefined,
        sort: sortBy,
        limit,
        offset: page * limit,
      });
      setMods(response.mods);
      setTotal(response.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load mods");
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, filterType, filterTag, sortBy, page]);

  const fetchTags = async () => {
    try {
      const data = await modsApi.getTags();
      setTags(data);
    } catch {
      // Tags are optional
    }
  };

  useEffect(() => {
    fetchTags();
  }, []);

  useEffect(() => {
    fetchMods();
  }, [fetchMods]);

  // Reset page when filters change
  useEffect(() => {
    setPage(0);
  }, [searchQuery, filterType, filterTag, sortBy]);

  const openModDetail = async (mod: Mod) => {
    setLoadingDetail(true);
    try {
      const detail = await modsApi.get(mod.slug);
      setSelectedMod(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load mod details");
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleInstall = async () => {
    if (!selectedMod || selectedMod.versions.length === 0) return;

    setInstalling(true);
    try {
      const latestVersion = selectedMod.versions[0];

      // Get download URL from API
      const { downloadUrl, fileName } = await modsApi.getDownloadUrl(
        selectedMod.id,
        latestVersion.id
      );

      // Download and import via Tauri with registry metadata
      await invoke("download_and_import_mod", {
        url: downloadUrl,
        fileName,
        registryMeta: {
          modId: selectedMod.id,
          slug: selectedMod.slug,
          name: selectedMod.name,
          modType: selectedMod.modType,
        },
      });

      // Refresh library
      await loadLibrary();

      // Close modal
      setSelectedMod(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to install mod");
    } finally {
      setInstalling(false);
    }
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="flex flex-col h-full">
      <header className="px-5 py-4 border-b border-border-subtle bg-bg-base/50 pt-10">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-accent-muted flex items-center justify-center">
              <Compass className="w-4 h-4 text-accent-500" strokeWidth={2} />
            </div>
            <div>
              <h1 className="text-[15px] font-bold text-text-primary tracking-tight">
                Explore Mods
              </h1>
              <p className="text-[10px] text-text-muted mono uppercase tracking-wider">
                {total} MODS AVAILABLE
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-9 px-3 rounded-lg text-[11px] text-text-primary focus:outline-none transition-colors cursor-pointer"
              style={{
                background: "linear-gradient(180deg, #1a1a1a 0%, #0d0d0d 100%)",
                boxShadow: "inset 0 1px 2px rgba(0,0,0,0.3), 0 1px 0 rgba(255,255,255,0.03)",
                border: "1px solid #333",
              }}
            >
              {sortOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              onClick={() => fetchMods()}
              className="p-2 rounded-md text-text-muted hover:text-text-tertiary hover:bg-bg-elevated transition-colors duration-150"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4" strokeWidth={1.5} />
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
              placeholder="Search mods..."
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
            {(["vehicle", "map", "ui", "mixed"] as ModType[]).map((type) => {
              const config = modTypeConfig[type];
              const isActive = filterType === type;
              return (
                <button
                  key={type}
                  onClick={() => setFilterType(filterType === type ? null : type)}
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
                    border: isActive ? "1px solid currentColor" : "1px solid #333",
                  }}
                >
                  <config.icon className="w-3 h-3" strokeWidth={2} />
                  {config.label}
                </button>
              );
            })}
          </div>
        </div>

        {tags.length > 0 && (
          <div className="flex items-center gap-1.5 mt-3 overflow-x-auto">
            {tags.map((tag) => {
              const isActive = filterTag === tag.id;
              return (
                <button
                  key={tag.id}
                  onClick={() => setFilterTag(filterTag === tag.id ? null : tag.id)}
                  className={`px-2 py-1 rounded text-[10px] whitespace-nowrap transition-all ${
                    isActive ? "text-accent-400" : "text-text-tertiary"
                  }`}
                  style={{
                    background: isActive
                      ? "linear-gradient(180deg, rgba(249,115,22,0.15) 0%, rgba(194,65,12,0.1) 100%)"
                      : "linear-gradient(180deg, #1a1a1a 0%, #141414 100%)",
                    boxShadow: isActive
                      ? "0 0 6px rgba(249,115,22,0.15), inset 0 1px 0 rgba(255,255,255,0.08)"
                      : "inset 0 1px 2px rgba(0,0,0,0.2), 0 1px 0 rgba(255,255,255,0.02)",
                    border: isActive ? "1px solid rgba(249,115,22,0.25)" : "1px solid #2a2a2a",
                  }}
                >
                  {tag.name}
                </button>
              );
            })}
          </div>
        )}
      </header>

      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="w-6 h-6 border-2 border-accent-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center h-full">
            <p className="text-[14px] text-error font-medium">{error}</p>
            <button
              onClick={() => fetchMods()}
              className="mt-4 px-4 py-2 rounded-md text-[12px] font-semibold text-accent-500 bg-accent-muted hover:bg-accent-500/20 transition-colors"
            >
              Try Again
            </button>
          </div>
        ) : mods.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full">
            <Search className="w-10 h-10 text-text-muted mb-4" strokeWidth={1.5} />
            <p className="text-[14px] text-text-tertiary font-medium">
              No mods found
            </p>
            <p className="text-[11px] text-text-muted mt-1">
              Try a different search or filter
            </p>
          </div>
        ) : (
          <>
            <div className="p-5 grid grid-cols-3 gap-4">
              <AnimatePresence mode="popLayout">
                {mods.map((mod) => (
                  <ModCard
                    key={mod.id}
                    mod={mod}
                    onClick={() => openModDetail(mod)}
                  />
                ))}
              </AnimatePresence>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 py-4 border-t border-border-subtle">
                <button
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0}
                  className="p-2 rounded-md text-text-muted hover:text-text-tertiary hover:bg-bg-elevated disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-[12px] text-text-secondary">
                  Page {page + 1} of {totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  disabled={page >= totalPages - 1}
                  className="p-2 rounded-md text-text-muted hover:text-text-tertiary hover:bg-bg-elevated disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {loadingDetail && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Loader2 className="w-8 h-8 text-accent-500 animate-spin" />
        </div>
      )}

      <AnimatePresence>
        {selectedMod && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-8"
            onClick={() => setSelectedMod(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="metal-panel rounded-lg w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col"
            >
              <div className="relative">
                <div className="h-40 bg-bg-base overflow-hidden">
                  {selectedMod.thumbnailUrl ? (
                    <img
                      src={selectedMod.thumbnailUrl}
                      alt={selectedMod.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      {(() => {
                        const Icon = modTypeConfig[selectedMod.modType].icon;
                        return <Icon className="w-16 h-16 text-text-muted" strokeWidth={1} />;
                      })()}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => setSelectedMod(null)}
                  className="absolute top-3 right-3 p-2 rounded-lg bg-black/50 text-white hover:bg-black/70 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5">
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <TireCompoundBadge
                        compound={modTypeToCompound(selectedMod.modType)}
                        label={modTypeConfig[selectedMod.modType].label}
                        size="sm"
                      />
                    </div>
                    <h2 className="text-xl font-bold text-text-primary">
                      {selectedMod.name}
                    </h2>
                    <p className="text-[12px] text-text-muted flex items-center gap-1 mt-1">
                      <User className="w-3 h-3" />
                      {selectedMod.authorName}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 text-[12px] text-text-tertiary">
                    <span className="flex items-center gap-1">
                      <Download className="w-4 h-4" />
                      {formatNumber(selectedMod.downloadCount)}
                    </span>
                    <span className="flex items-center gap-1">
                      <Heart className="w-4 h-4" />
                      {formatNumber(selectedMod.favoriteCount)}
                    </span>
                  </div>
                </div>

                <p className="text-[13px] text-text-secondary mb-4">
                  {selectedMod.shortDescription}
                </p>

                {selectedMod.description && (
                  <div className="inset-panel rounded-lg p-4 mb-4">
                    <pre className="text-[12px] text-text-secondary whitespace-pre-wrap font-sans">
                      {selectedMod.description}
                    </pre>
                  </div>
                )}

                {selectedMod.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {selectedMod.tags.map((tag) => (
                      <span
                        key={tag.id}
                        className="px-2 py-1 rounded text-[10px] bg-bg-elevated text-text-tertiary"
                      >
                        {tag.name}
                      </span>
                    ))}
                  </div>
                )}

                {selectedMod.versions.length > 0 && (
                  <div className="mb-4">
                    <h3 className="text-[11px] font-bold text-text-muted uppercase tracking-wider mb-2">
                      Versions
                    </h3>
                    <div className="space-y-2">
                      {selectedMod.versions.slice(0, 3).map((version, index) => (
                        <div
                          key={version.id}
                          className={`inset-panel rounded-lg p-3 ${index === 0 ? "border border-accent-500/30" : ""}`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <FileArchive className="w-4 h-4 text-accent-500" />
                              <span className="text-[12px] font-mono font-medium text-text-primary">
                                v{version.version}
                              </span>
                              {index === 0 && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] bg-accent-muted text-accent-500 font-bold uppercase">
                                  Latest
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 text-[10px] text-text-muted">
                              <span>{formatFileSize(version.fileSize)}</span>
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                {formatDate(version.createdAt)}
                              </span>
                            </div>
                          </div>
                          {version.changelog && (
                            <p className="text-[11px] text-text-tertiary mt-2">
                              {version.changelog}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {selectedMod.screenshots.length > 0 && (
                  <div>
                    <h3 className="text-[11px] font-bold text-text-muted uppercase tracking-wider mb-2">
                      Screenshots
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      {selectedMod.screenshots.map((screenshot) => (
                        <a
                          key={screenshot.id}
                          href={screenshot.imageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block aspect-video rounded-lg overflow-hidden border border-border-subtle hover:border-accent-500 transition-colors"
                        >
                          <img
                            src={screenshot.imageUrl}
                            alt={screenshot.caption || "Screenshot"}
                            className="w-full h-full object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-border-subtle flex items-center justify-between">
                <button
                  onClick={() => setSelectedMod(null)}
                  className="px-4 py-2 rounded-md text-[12px] font-semibold text-text-secondary hover:text-text-primary bg-bg-elevated hover:bg-bg-muted transition-colors"
                >
                  Close
                </button>
                <button
                  onClick={handleInstall}
                  disabled={installing || selectedMod.versions.length === 0}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-md text-[12px] font-bold uppercase tracking-wider text-white bg-accent-500 hover:bg-accent-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors press-effect"
                >
                  {installing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Installing...
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      Install Mod
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
