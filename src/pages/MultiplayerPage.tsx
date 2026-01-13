import {
  Search,
  X,
  Users,
  Map,
  Star,
  RefreshCw,
  Play,
  AlertCircle,
  ExternalLink,
  Globe,
  Shield,
  Filter,
} from "lucide-react";
import { useEffect, useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useBeamMPStore, useProfileStore } from "@/stores";
import { useBeamNG } from "@/hooks";
import type { BeamMPServer } from "@/types";

function formatMapName(map: string): string {
  const match = map.match(/\/levels\/([^/]+)/);
  if (match) {
    return match[1].replace(/_/g, " ").replace(/v\d+$/, "").trim();
  }
  return map || "Unknown";
}

function ServerCard({
  server,
  isFavorite,
  onToggleFavorite,
  onConnect,
  isConnecting,
}: {
  server: BeamMPServer;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onConnect: () => void;
  isConnecting: boolean;
}) {
  const playerRatio = server.maxPlayers > 0 ? server.players / server.maxPlayers : 0;
  const isFull = server.players >= server.maxPlayers;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="group metal-panel rounded-lg overflow-hidden hover:border-border-default transition-all duration-200"
    >
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
              server.official
                ? "bg-dash-muted"
                : "bg-bg-elevated"
            }`}
          >
            {server.official ? (
              <Shield className="w-5 h-5 text-dash-400" strokeWidth={1.5} />
            ) : (
              <Globe className="w-5 h-5 text-text-muted" strokeWidth={1.5} />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-[13px] font-semibold text-text-primary truncate">
                {server.name}
              </h3>
              {server.official && (
                <span className="px-1.5 py-0.5 rounded text-[9px] bg-dash-muted text-dash-400 font-bold uppercase flex-shrink-0">
                  Official
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 mt-1">
              <span className="flex items-center gap-1 text-[11px] text-text-muted">
                <Map className="w-3 h-3" />
                {formatMapName(server.map)}
              </span>

              {server.owner && (
                <span className="text-[11px] text-text-muted truncate">
                  by {server.owner}
                </span>
              )}
            </div>

            {server.sdesc && (
              <p className="text-[11px] text-text-tertiary mt-1.5 line-clamp-1">
                {server.sdesc}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 flex-shrink-0">
            <div className="text-right">
              <div className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-text-muted" />
                <span
                  className={`text-[14px] font-bold mono ${
                    isFull ? "text-error" : "text-text-primary"
                  }`}
                >
                  {server.players}/{server.maxPlayers}
                </span>
              </div>
              <div className="w-16 h-1.5 rounded-full bg-bg-elevated mt-1 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    isFull
                      ? "bg-error"
                      : playerRatio > 0.8
                      ? "bg-warning"
                      : "bg-success"
                  }`}
                  style={{ width: `${Math.min(100, playerRatio * 100)}%` }}
                />
              </div>
            </div>

            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite();
              }}
              className={`p-2 rounded-md transition-colors ${
                isFavorite
                  ? "text-warning bg-warning/10"
                  : "text-text-muted hover:text-warning hover:bg-warning/10"
              }`}
              title={isFavorite ? "Remove from favorites" : "Add to favorites"}
            >
              <Star
                className="w-4 h-4"
                fill={isFavorite ? "currentColor" : "none"}
                strokeWidth={1.5}
              />
            </button>

            <button
              onClick={(e) => {
                e.stopPropagation();
                onConnect();
              }}
              disabled={isConnecting}
              className="flex items-center gap-1.5 px-3 py-2 rounded-md text-[11px] font-bold uppercase tracking-wider text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all press-effect"
              style={{
                background: "linear-gradient(180deg, #f97316 0%, #c2410c 100%)",
                boxShadow: "0 0 12px rgba(249,115,22,0.3), inset 0 1px 0 rgba(255,255,255,0.2)",
                border: "1px solid #ea580c",
              }}
            >
              {isConnecting ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" fill="currentColor" />
              )}
              Play
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export function MultiplayerPage() {
  const {
    info,
    servers,
    favorites,
    isDetecting,
    isLoadingServers,
    isLaunching,
    error,
    searchQuery,
    sortBy,
    showOfficial,
    showEmpty,
    detectBeamMP,
    fetchServers,
    connectToServer,
    toggleFavorite,
    setSearchQuery,
    setSortBy,
    setShowOfficial,
    setShowEmpty,
    clearError,
  } = useBeamMPStore();

  const { activeProfileId, loadProfiles } = useProfileStore();
  const { beamngInfo } = useBeamNG();
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => { loadProfiles(); }, [loadProfiles]);
  useEffect(() => { detectBeamMP(); }, [detectBeamMP]);
  useEffect(() => { if (info?.detected) fetchServers(); }, [info?.detected, fetchServers]);

  const filteredServers = useMemo(() => {
    let result = [...servers];

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (s) =>
          s.name.toLowerCase().includes(query) ||
          s.owner.toLowerCase().includes(query) ||
          s.sdesc.toLowerCase().includes(query) ||
          formatMapName(s.map).toLowerCase().includes(query)
      );
    }

    if (!showOfficial) {
      result = result.filter((s) => !s.official);
    }

    if (!showEmpty) {
      result = result.filter((s) => s.players > 0);
    }

    result.sort((a, b) => {
      const aFav = favorites.includes(a.ip);
      const bFav = favorites.includes(b.ip);
      if (aFav && !bFav) return -1;
      if (!aFav && bFav) return 1;

      switch (sortBy) {
        case "players":
          return b.players - a.players;
        case "name":
          return a.name.localeCompare(b.name);
        case "map":
          return formatMapName(a.map).localeCompare(formatMapName(b.map));
        default:
          return 0;
      }
    });

    return result;
  }, [servers, searchQuery, sortBy, showOfficial, showEmpty, favorites]);

  const handleConnect = async (server: BeamMPServer) => {
    if (!activeProfileId) {
      useBeamMPStore.setState({ error: "No profile selected. Please create a profile first." });
      return;
    }
    if (!beamngInfo?.activeVersion) {
      useBeamMPStore.setState({ error: "BeamNG.drive not detected. Please launch the game once first." });
      return;
    }
    await connectToServer(server, activeProfileId, beamngInfo.activeVersion);
  };

  if (!isDetecting && !info?.detected) {
    return (
      <div className="flex flex-col h-full">
        <header className="px-5 py-4 border-b border-border-subtle bg-bg-base/50 pt-10">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-accent-muted flex items-center justify-center">
              <Globe className="w-4 h-4 text-accent-500" strokeWidth={2} />
            </div>
            <div>
              <h1 className="text-[15px] font-bold text-text-primary tracking-tight">
                Multiplayer
              </h1>
              <p className="text-[10px] text-text-muted mono uppercase tracking-wider">
                BeamMP Integration
              </p>
            </div>
          </div>
        </header>

        <div className="flex-1 flex flex-col items-center justify-center p-8">
          <div className="w-16 h-16 rounded-2xl bg-error/10 flex items-center justify-center mb-4">
            <AlertCircle className="w-8 h-8 text-error" strokeWidth={1.5} />
          </div>
          <h2 className="text-[16px] font-bold text-text-primary mb-2">
            BeamMP Not Found
          </h2>
          <p className="text-[13px] text-text-tertiary text-center max-w-md mb-6">
            BeamMP is required for multiplayer functionality. Please install the BeamMP launcher to play with others.
          </p>
          <a
            href="https://beammp.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-5 py-2.5 rounded-md text-[12px] font-bold uppercase tracking-wider text-white transition-all"
            style={{
              background: "linear-gradient(180deg, #f97316 0%, #c2410c 100%)",
              boxShadow: "0 0 15px rgba(249,115,22,0.3), inset 0 1px 0 rgba(255,255,255,0.2)",
              border: "1px solid #ea580c",
            }}
          >
            <ExternalLink className="w-4 h-4" />
            Get BeamMP
          </a>
          <button
            onClick={() => detectBeamMP()}
            className="mt-4 px-4 py-2 rounded-md text-[11px] font-semibold text-text-secondary transition-all"
            style={{
              background: "linear-gradient(180deg, #1a1a1a 0%, #0d0d0d 100%)",
              boxShadow: "inset 0 1px 2px rgba(0,0,0,0.3), 0 1px 0 rgba(255,255,255,0.03)",
              border: "1px solid #333",
            }}
          >
            Check Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <header className="px-5 py-4 border-b border-border-subtle bg-bg-base/50 pt-10">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-accent-muted flex items-center justify-center">
              <Globe className="w-4 h-4 text-accent-500" strokeWidth={2} />
            </div>
            <div>
              <h1 className="text-[15px] font-bold text-text-primary tracking-tight">
                Multiplayer
              </h1>
              <p className="text-[10px] text-text-muted mono uppercase tracking-wider">
                {filteredServers.length} SERVERS • {servers.reduce((acc, s) => acc + s.players, 0)} PLAYERS ONLINE
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "players" | "name" | "map")}
              className="h-9 px-3 rounded-lg text-[11px] text-text-primary focus:outline-none transition-colors cursor-pointer"
              style={{
                background: "linear-gradient(180deg, #1a1a1a 0%, #0d0d0d 100%)",
                boxShadow: "inset 0 1px 2px rgba(0,0,0,0.3), 0 1px 0 rgba(255,255,255,0.03)",
                border: "1px solid #333",
              }}
            >
              <option value="players">Most Players</option>
              <option value="name">Name</option>
              <option value="map">Map</option>
            </select>

            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`p-2 rounded-md transition-all ${showFilters ? "text-accent-400" : "text-text-muted"}`}
              style={{
                background: showFilters
                  ? "linear-gradient(180deg, rgba(249,115,22,0.2) 0%, rgba(194,65,12,0.15) 100%)"
                  : "linear-gradient(180deg, #1a1a1a 0%, #0d0d0d 100%)",
                boxShadow: showFilters
                  ? "0 0 8px rgba(249,115,22,0.2), inset 0 1px 0 rgba(255,255,255,0.1)"
                  : "inset 0 1px 2px rgba(0,0,0,0.3), 0 1px 0 rgba(255,255,255,0.03)",
                border: showFilters ? "1px solid rgba(249,115,22,0.3)" : "1px solid #333",
              }}
              title="Filters"
            >
              <Filter className="w-4 h-4" strokeWidth={1.5} />
            </button>

            <button
              onClick={() => fetchServers()}
              disabled={isLoadingServers}
              className="p-2 rounded-md text-text-muted hover:text-text-tertiary hover:bg-bg-elevated transition-colors duration-150 disabled:opacity-50"
              title="Refresh"
            >
              <RefreshCw
                className={`w-4 h-4 ${isLoadingServers ? "animate-spin" : ""}`}
                strokeWidth={1.5}
              />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted"
              strokeWidth={2}
            />
            <input
              type="text"
              placeholder="Search servers..."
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
        </div>

        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="flex items-center gap-4 mt-3 pt-3 border-t border-border-subtle">
                <label className="flex items-center gap-2 cursor-pointer group">
                  <div
                    className="w-4 h-4 rounded-sm flex items-center justify-center transition-all"
                    style={{
                      background: showOfficial
                        ? "linear-gradient(180deg, #f97316 0%, #c2410c 100%)"
                        : "linear-gradient(180deg, #1a1a1a 0%, #0d0d0d 100%)",
                      boxShadow: showOfficial
                        ? "0 0 6px rgba(249,115,22,0.3), inset 0 1px 0 rgba(255,255,255,0.2)"
                        : "inset 0 1px 2px rgba(0,0,0,0.4), 0 1px 0 rgba(255,255,255,0.03)",
                      border: showOfficial ? "1px solid #ea580c" : "1px solid #333",
                    }}
                    onClick={() => setShowOfficial(!showOfficial)}
                  >
                    {showOfficial && (
                      <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </div>
                  <span className="text-[11px] text-text-secondary group-hover:text-text-primary transition-colors">Show Official</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer group">
                  <div
                    className="w-4 h-4 rounded-sm flex items-center justify-center transition-all"
                    style={{
                      background: showEmpty
                        ? "linear-gradient(180deg, #f97316 0%, #c2410c 100%)"
                        : "linear-gradient(180deg, #1a1a1a 0%, #0d0d0d 100%)",
                      boxShadow: showEmpty
                        ? "0 0 6px rgba(249,115,22,0.3), inset 0 1px 0 rgba(255,255,255,0.2)"
                        : "inset 0 1px 2px rgba(0,0,0,0.4), 0 1px 0 rgba(255,255,255,0.03)",
                      border: showEmpty ? "1px solid #ea580c" : "1px solid #333",
                    }}
                    onClick={() => setShowEmpty(!showEmpty)}
                  >
                    {showEmpty && (
                      <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </div>
                  <span className="text-[11px] text-text-secondary group-hover:text-text-primary transition-colors">Show Empty</span>
                </label>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {error && (
        <div className="px-5 py-3 bg-error/10 border-b border-error/30 flex items-center justify-between">
          <span className="text-[12px] text-error">{error}</span>
          <button
            onClick={clearError}
            className="text-error hover:text-error/80"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto">
        {isLoadingServers && servers.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="w-6 h-6 border-2 border-accent-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filteredServers.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full">
            <Search className="w-10 h-10 text-text-muted mb-4" strokeWidth={1.5} />
            <p className="text-[14px] text-text-tertiary font-medium">
              No servers found
            </p>
            <p className="text-[11px] text-text-muted mt-1">
              Try a different search or adjust filters
            </p>
          </div>
        ) : (
          <div className="p-5 space-y-3">
            <AnimatePresence mode="popLayout">
              {filteredServers.map((server) => (
                <ServerCard
                  key={`${server.ip}:${server.port}`}
                  server={server}
                  isFavorite={favorites.includes(server.ip)}
                  onToggleFavorite={() => toggleFavorite(server.ip)}
                  onConnect={() => handleConnect(server)}
                  isConnecting={isLaunching}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      <div className="px-5 py-2.5 border-t border-border-subtle bg-bg-base flex items-center justify-between">
        <span className="text-[9px] text-text-muted mono uppercase tracking-wider">
          Powered by BeamMP
        </span>
        <span className="text-[9px] text-text-muted mono uppercase tracking-wider">
          BLM-MP-{new Date().getFullYear()}
        </span>
      </div>
    </div>
  );
}
