import { useState, useEffect, useRef, createContext, useContext, useCallback, useMemo, type ReactNode } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { motion, AnimatePresence } from "framer-motion";
import { Minus, Square, X, Copy, CheckCircle, AlertCircle, Zap, Upload, Globe, Users, MapPin, Car, ChevronUp, User, Info } from "lucide-react";
import { cn } from "@/lib/cn";
import type { MultiplayerInfo, GameDetectionSource } from "@/types";

type IslandState = "idle" | "notification" | "launching" | "importing" | "dragging" | "expanded";
type NotificationType = "success" | "error" | "info";

interface IslandNotification {
  id: string;
  type: NotificationType;
  message: string;
  duration?: number;
}

interface IslandContextValue {
  state: IslandState;
  notification: IslandNotification | null;
  launchProgress: number | undefined;
  importStage: string;
  importComplete: boolean;
  importedCount: number;
  showNotification: (type: NotificationType, message: string, duration?: number) => void;
  setLaunching: (progress?: number) => void;
  clearLaunching: () => void;
  setDragging: (isDragging: boolean) => void;
  setImporting: (stage: string) => void;
  setImportComplete: (count: number, onAcknowledge?: () => void) => void;
  acknowledgeImport: () => void;
}

const IslandContext = createContext<IslandContextValue | null>(null);

export function useIsland() {
  const context = useContext(IslandContext);
  if (!context) {
    throw new Error("useIsland must be used within DynamicIslandProvider");
  }
  return context;
}

interface DynamicIslandProviderProps {
  children: ReactNode;
}

export function DynamicIslandProvider({ children }: DynamicIslandProviderProps) {
  const [state, setState] = useState<IslandState>("idle");
  const [notification, setNotification] = useState<IslandNotification | null>(null);
  const [launchProgress, setLaunchProgress] = useState<number | undefined>(undefined);
  const [importStage, setImportStageState] = useState("");
  const [importComplete, setImportCompleteState] = useState(false);
  const [importedCount, setImportedCountState] = useState(0);
  const [importAcknowledgeCallback, setImportAcknowledgeCallback] = useState<(() => void) | null>(null);

  const showNotification = useCallback((type: NotificationType, message: string, duration = 3000) => {
    const id = crypto.randomUUID();
    setNotification({ id, type, message, duration });
    setState("notification");

    if (duration > 0) {
      setTimeout(() => {
        setNotification((prev) => (prev?.id === id ? null : prev));
        setState((prev) => (prev === "notification" ? "idle" : prev));
      }, duration);
    }
  }, []);

  const setLaunching = useCallback((progress?: number) => {
    setLaunchProgress(progress);
    setState("launching");
  }, []);

  const clearLaunching = useCallback(() => {
    setLaunchProgress(undefined);
    setState("idle");
  }, []);

  const setDragging = useCallback((isDragging: boolean) => {
    setState(isDragging ? "dragging" : "idle");
  }, []);

  const setImporting = useCallback((stage: string) => {
    setImportStageState(stage);
    setImportCompleteState(false);
    setState("importing");
  }, []);

  const setImportComplete = useCallback((count: number, onAcknowledge?: () => void) => {
    setImportedCountState(count);
    setImportCompleteState(true);
    if (onAcknowledge) {
      setImportAcknowledgeCallback(() => onAcknowledge);
    }
  }, []);

  const acknowledgeImport = useCallback(() => {
    importAcknowledgeCallback?.();
    setImportAcknowledgeCallback(null);
    setImportCompleteState(false);
    setImportStageState("");
    setImportedCountState(0);
    setState("idle");
  }, [importAcknowledgeCallback]);

  const contextValue = useMemo<IslandContextValue>(
    () => ({
      state,
      notification,
      launchProgress,
      importStage,
      importComplete,
      importedCount,
      showNotification,
      setLaunching,
      clearLaunching,
      setDragging,
      setImporting,
      setImportComplete,
      acknowledgeImport,
    }),
    [
      state,
      notification,
      launchProgress,
      importStage,
      importComplete,
      importedCount,
      showNotification,
      setLaunching,
      clearLaunching,
      setDragging,
      setImporting,
      setImportComplete,
      acknowledgeImport,
    ]
  );

  return (
    <IslandContext.Provider value={contextValue}>
      {children}
    </IslandContext.Provider>
  );
}

interface DynamicIslandProps {
  detected?: boolean;
  isGameRunning?: boolean;
  detectionSource?: GameDetectionSource;
  showNoModWarning?: boolean;
  activeProfileName?: string;
  mapName?: string | null;
  vehicleName?: string | null;
  multiplayer?: MultiplayerInfo | null;
}

export function DynamicIsland({
  detected,
  isGameRunning,
  detectionSource = "none",
  showNoModWarning = false,
  mapName,
  vehicleName,
  multiplayer,
}: DynamicIslandProps) {
  const [isMaximized, setIsMaximized] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const islandRef = useRef<HTMLDivElement>(null);
  const appWindow = getCurrentWindow();
  const island = useIsland();

  const isExpanded = island.state !== "idle";
  const isDragging = island.state === "dragging";

  const isProcessFallback = Boolean(isGameRunning && detectionSource === "process");
  const isOnline = Boolean(isGameRunning && !isProcessFallback && multiplayer?.isOnline);
  const isConnectingMP = Boolean(isGameRunning && !isProcessFallback && !isOnline && multiplayer?.isConnecting);
  const serverName = multiplayer?.serverName ?? null;
  const players = multiplayer?.players ?? null;
  const maxPlayers = multiplayer?.maxPlayers ?? null;
  const ping = multiplayer?.ping ?? null;
  const playerCountLabel = players != null
    ? (maxPlayers != null ? `${players}/${maxPlayers}` : `${players}`)
    : null;

  const canExpand = Boolean(isGameRunning && island.state === "idle");
  const showExpandedDetail = canExpand && isDetailOpen;

  useEffect(() => {
    const checkMaximized = async () => {
      setIsMaximized(await appWindow.isMaximized());
    };
    checkMaximized();

    const unlisten = appWindow.onResized(async () => {
      setIsMaximized(await appWindow.isMaximized());
    });

    return () => { unlisten.then((fn) => fn()); };
  }, [appWindow]);

  useEffect(() => {
    if (!canExpand) {
      setIsDetailOpen(false);
    }
  }, [canExpand]);

  useEffect(() => {
    if (!isDetailOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (islandRef.current && !islandRef.current.contains(event.target as Node)) {
        setIsDetailOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsDetailOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isDetailOpen]);

  const handleMouseDown = async (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button, [data-no-drag]")) return;
    await appWindow.startDragging();
  };

  const handleDoubleClick = async (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button, [data-no-drag]")) return;
    await appWindow.toggleMaximize();
  };

  const getIslandDimensions = () => {
    if (showExpandedDetail) {
      if (isProcessFallback) {
        return { width: 380, height: 112, borderRadius: 22 };
      }
      return { width: 396, height: 136, borderRadius: 22 };
    }

    switch (island.state) {
      case "dragging":
        return { width: 280, height: 80, borderRadius: 24 };
      case "notification":
        return { width: 320, height: 40, borderRadius: 50 };
      case "launching":
      case "importing":
        return { width: 200, height: 40, borderRadius: 50 };
      default: {
        if (!isGameRunning) {
          return { width: 120, height: 32, borderRadius: 50 };
        }
        if (isProcessFallback) {
          return { width: showNoModWarning ? 215 : 150, height: 32, borderRadius: 50 };
        }
        if (isOnline) {
          const itemCount = [mapName, serverName, playerCountLabel].filter(Boolean).length;
          return {
            width: mapName && serverName && playerCountLabel ? 390 : itemCount >= 2 ? 300 : 200,
            height: 32,
            borderRadius: 50,
          };
        }
        if (isConnectingMP) {
          return { width: serverName ? 280 : 180, height: 32, borderRadius: 50 };
        }
        return {
          width: mapName && vehicleName ? 396 : mapName ? 275 : vehicleName ? 255 : 205,
          height: 32,
          borderRadius: 50,
        };
      }
    }
  };

  const dimensions = getIslandDimensions();

  const statusDotClass = isOnline
    ? "bg-emerald-500"
    : isConnectingMP
    ? "bg-sky-400"
    : isGameRunning
    ? "bg-green-500"
    : detected
    ? "bg-accent-500"
    : "bg-zinc-600";

  const statusDotShadow = isOnline
    ? "0 0 8px rgba(16, 185, 129, 0.9)"
    : isConnectingMP
    ? "0 0 8px rgba(56, 189, 248, 0.85)"
    : isGameRunning
    ? "0 0 6px rgba(34, 197, 94, 0.8)"
    : detected
    ? "0 0 6px rgba(249, 115, 22, 0.6)"
    : "none";

  return (
    <header
      className="absolute top-0 left-0 right-0 h-10 flex items-center justify-between select-none z-50"
      onMouseDown={handleMouseDown}
      onDoubleClick={handleDoubleClick}
    >
      <div className="w-20" />

      <div className="absolute -translate-x-1/2 top-1.5" style={{ left: 'calc(50% + 32px)' }}>
        <motion.div
          ref={islandRef}
          data-no-drag={canExpand ? "true" : undefined}
          title={
            canExpand
              ? isProcessFallback
                ? showNoModWarning
                  ? "Detected via BeamNG process (Companion Mod not connected). Click for info."
                  : "BeamNG is running. Waiting for companion mod..."
                : isDetailOpen
                ? "Click to collapse"
                : "Click for live session details"
              : undefined
          }
          onClick={() => {
            if (canExpand) setIsDetailOpen((prev) => !prev);
          }}
          className={cn(
            "relative flex items-center justify-center overflow-hidden border",
            canExpand && "cursor-pointer"
          )}
          style={{
            background: "#000",
            borderColor: showExpandedDetail ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.06)",
            boxShadow: showExpandedDetail
              ? "0 12px 32px rgba(0,0,0,0.65)"
              : "0 2px 10px rgba(0,0,0,0.4)",
          }}
          animate={{
            width: dimensions.width,
            height: dimensions.height,
            borderRadius: dimensions.borderRadius,
          }}
          transition={{
            type: "spring",
            stiffness: 500,
            damping: 35,
            mass: 0.8,
          }}
        >
          <motion.div
            className="absolute left-2.5 flex items-center justify-center pointer-events-none"
            animate={{
              opacity: isDragging || showExpandedDetail ? 0 : 1,
              scale: isExpanded ? 0.9 : 1,
            }}
            transition={{ duration: 0.2 }}
          >
            <div
              className={cn("w-2 h-2 rounded-full", statusDotClass)}
              style={{ boxShadow: statusDotShadow }}
            />
          </motion.div>

          <AnimatePresence mode="wait">
            {showExpandedDetail && (
              <motion.div
                key="expanded-detail"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.16 }}
                className="w-full h-full p-3.5 flex flex-col justify-between gap-2"
              >
                {isProcessFallback ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn("w-2 h-2 rounded-full shrink-0", statusDotClass)}
                          style={{ boxShadow: statusDotShadow }}
                        />
                        <span className="text-[11px] font-semibold text-zinc-100 truncate">
                          BeamNG Running
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {showNoModWarning ? (
                          <span className="text-[9px] font-semibold uppercase tracking-wider text-amber-400 bg-amber-500/15 px-1.5 py-0.5 rounded-full">
                            Process Fallback
                          </span>
                        ) : (
                          <span className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400 bg-zinc-800 px-1.5 py-0.5 rounded-full">
                            Syncing...
                          </span>
                        )}
                        <ChevronUp className="w-3.5 h-3.5 text-zinc-500" />
                      </div>
                    </div>

                    {showNoModWarning ? (
                      <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl px-2.5 py-2 flex items-start gap-2">
                        <Info className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <p className="text-[10px] leading-relaxed text-zinc-300">
                          Detected via BeamNG process. Companion mod is not connected, so live map, vehicle &amp; BeamMP details are unavailable.
                        </p>
                      </div>
                    ) : (
                      <div className="bg-zinc-900/90 border border-zinc-800/80 rounded-xl px-2.5 py-2 flex items-start gap-2">
                        <Info className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
                        <p className="text-[10px] leading-relaxed text-zinc-300">
                          BeamNG is running. Waiting for live data from the companion mod (e.g. during startup or level loading).
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn("w-2 h-2 rounded-full shrink-0", statusDotClass)}
                          style={{ boxShadow: statusDotShadow }}
                        />
                        <span className="text-[11px] font-semibold text-zinc-100 truncate">
                          {isOnline
                            ? "BeamMP Multiplayer"
                            : isConnectingMP
                            ? "Joining BeamMP..."
                            : "BeamNG.drive"}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {ping != null && (isOnline || isConnectingMP) && (
                          <span className="text-[10px] mono text-zinc-400">{ping} ms</span>
                        )}
                        <ChevronUp className="w-3.5 h-3.5 text-zinc-500" />
                      </div>
                    </div>

                    {isOnline || isConnectingMP ? (
                      <div className="bg-zinc-900/90 border border-zinc-800/80 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Globe className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span
                            className="text-[11px] font-medium text-zinc-100 truncate"
                            title={serverName ?? undefined}
                          >
                            {serverName || "BeamMP Server"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Users className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-[11px] font-semibold mono text-emerald-400">
                            {playerCountLabel ?? "—"}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-zinc-900/90 border border-zinc-800/80 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <User className="w-3.5 h-3.5 text-accent-400 shrink-0" />
                          <span className="text-[11px] font-medium text-zinc-100">
                            Singleplayer
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-zinc-900/90 border border-zinc-800/80 rounded-xl px-2.5 py-1.5 flex items-center gap-1.5 min-w-0">
                        <MapPin className="w-3.5 h-3.5 text-accent-400 shrink-0" />
                        <span
                          className="text-[11px] text-zinc-200 truncate"
                          title={mapName ?? undefined}
                        >
                          {mapName || "Main Menu"}
                        </span>
                      </div>
                      <div className="bg-zinc-900/90 border border-zinc-800/80 rounded-xl px-2.5 py-1.5 flex items-center gap-1.5 min-w-0">
                        <Car className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        <span
                          className="text-[11px] text-zinc-300 truncate"
                          title={vehicleName ?? undefined}
                        >
                          {vehicleName || "No vehicle"}
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </motion.div>
            )}

            {island.state === "idle" && !showExpandedDetail && (
              <motion.div
                key="idle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className={cn(
                  "flex items-center justify-center gap-1.5 min-w-0 w-full",
                  isGameRunning ? "pl-6 pr-3" : "px-2"
                )}
              >
                {!isGameRunning ? (
                  <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">
                    {detected ? "Ready" : "Offline"}
                  </span>
                ) : isProcessFallback ? (
                  <>
                    <span className="text-[10px] font-medium text-zinc-200 shrink-0">
                      BeamNG Running
                    </span>
                    {showNoModWarning && (
                      <>
                        <span className="text-zinc-600 text-[10px] shrink-0">|</span>
                        <Info className="w-3 h-3 text-amber-400 shrink-0" />
                        <span className="text-[10px] text-amber-400/90 shrink-0">No Mod</span>
                      </>
                    )}
                  </>
                ) : isOnline ? (
                  <>
                    {mapName && (
                      <>
                        <MapPin className="w-3 h-3 text-zinc-400 shrink-0" />
                        <span className="text-[10px] font-medium text-zinc-200 truncate max-w-[105px]">
                          {mapName}
                        </span>
                      </>
                    )}
                    {serverName && (
                      <>
                        {mapName && <span className="text-zinc-600 text-[10px] shrink-0">|</span>}
                        <Globe className="w-3 h-3 text-emerald-400 shrink-0" />
                        <span className="text-[10px] text-zinc-300 truncate max-w-[140px]">
                          {serverName}
                        </span>
                      </>
                    )}
                    {playerCountLabel && (
                      <>
                        {(mapName || serverName) && <span className="text-zinc-600 text-[10px] shrink-0">|</span>}
                        <Users className="w-3 h-3 text-emerald-400 shrink-0" />
                        <span className="text-[10px] font-semibold mono text-zinc-200 shrink-0">
                          {playerCountLabel}
                        </span>
                      </>
                    )}
                    {!mapName && !serverName && !playerCountLabel && (
                      <>
                        <Globe className="w-3 h-3 text-emerald-400 shrink-0" />
                        <span className="text-[10px] font-medium text-zinc-200">Multiplayer</span>
                      </>
                    )}
                  </>
                ) : isConnectingMP ? (
                  <>
                    <Globe className="w-3 h-3 text-sky-400 shrink-0" />
                    <span className="text-[10px] font-medium text-sky-400 shrink-0">Joining</span>
                    {serverName && (
                      <span className="truncate max-w-[170px] text-[10px] text-zinc-200">
                        {serverName}
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    {mapName && (
                      <>
                        <MapPin className="w-3 h-3 text-zinc-400 shrink-0" />
                        <span className="text-[10px] font-medium text-zinc-200 truncate max-w-[115px]">
                          {mapName}
                        </span>
                        <span className="text-zinc-600 text-[10px] shrink-0">|</span>
                      </>
                    )}
                    <User className="w-3 h-3 text-zinc-400 shrink-0" />
                    <span className="text-[10px] font-medium text-zinc-300 shrink-0">
                      Singleplayer
                    </span>
                    {vehicleName ? (
                      <>
                        <span className="text-zinc-600 text-[10px] shrink-0">|</span>
                        <Car className="w-3 h-3 text-zinc-400 shrink-0" />
                        <span className="text-[10px] text-zinc-400 truncate max-w-[95px]">
                          {vehicleName}
                        </span>
                      </>
                    ) : !mapName ? (
                      <>
                        <span className="text-zinc-600 text-[10px] shrink-0">|</span>
                        <span className="text-[10px] text-zinc-400 shrink-0">Main Menu</span>
                      </>
                    ) : null}
                  </>
                )}
              </motion.div>
            )}

            {island.state === "dragging" && (
              <motion.div
                key="dragging"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col items-center justify-center gap-1"
              >
                <motion.div
                  animate={{ y: [0, -3, 0] }}
                  transition={{ duration: 1, repeat: Infinity, ease: "easeInOut" }}
                >
                  <Upload className="w-6 h-6 text-accent-500" strokeWidth={1.5} />
                </motion.div>
                <span className="text-[11px] font-semibold text-zinc-200">
                  Drop to import
                </span>
                <span className="text-[9px] text-zinc-500">
                  .zip mod files
                </span>
              </motion.div>
            )}

            {island.state === "notification" && island.notification && (
              <motion.div
                key="notification"
                initial={{ opacity: 0, filter: "blur(4px)" }}
                animate={{ opacity: 1, filter: "blur(0px)" }}
                exit={{ opacity: 0, filter: "blur(4px)" }}
                transition={{ duration: 0.2 }}
                className="flex items-center gap-2 pl-6 pr-3"
              >
                {island.notification.type === "success" && (
                  <CheckCircle className="w-4 h-4 text-green-500 shrink-0" strokeWidth={2} />
                )}
                {island.notification.type === "error" && (
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0" strokeWidth={2} />
                )}
                {island.notification.type === "info" && (
                  <Zap className="w-4 h-4 text-blue-500 shrink-0" strokeWidth={2} />
                )}
                <span className="text-[11px] text-zinc-200 font-medium truncate">
                  {island.notification.message}
                </span>
              </motion.div>
            )}

            {island.state === "launching" && (
              <motion.div
                key="launching"
                initial={{ opacity: 0, filter: "blur(4px)" }}
                animate={{ opacity: 1, filter: "blur(0px)" }}
                exit={{ opacity: 0, filter: "blur(4px)" }}
                transition={{ duration: 0.2 }}
                className="flex items-center gap-2 pl-6 pr-3"
              >
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  className="w-4 h-4 rounded-full border-2 border-accent-500/30 border-t-accent-500"
                />
                <span className="text-[11px] text-zinc-200 font-medium">
                  Launching...
                </span>
              </motion.div>
            )}

            {island.state === "importing" && (
              <motion.div
                key="importing"
                initial={{ opacity: 0, filter: "blur(4px)" }}
                animate={{ opacity: 1, filter: "blur(0px)" }}
                exit={{ opacity: 0, filter: "blur(4px)" }}
                transition={{ duration: 0.2 }}
                className="flex items-center gap-2 pl-6 pr-3"
              >
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
                  className="w-4 h-4 rounded-full border-2 border-accent-500/30 border-t-accent-500"
                />
                <span className="text-[11px] text-zinc-200 font-medium truncate">
                  {island.importComplete ? "Complete" : "Installing..."}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      <div className="flex items-center gap-1.5 pr-4 z-10">
        <button
          onClick={() => appWindow.minimize()}
          className="w-3 h-3 rounded-full bg-[#febc2e] hover:bg-[#febc2e]/80 transition-colors group flex items-center justify-center"
        >
          <Minus className="w-2 h-2 text-[#985700] opacity-0 group-hover:opacity-100" strokeWidth={3} />
        </button>
        <button
          onClick={() => appWindow.toggleMaximize()}
          className="w-3 h-3 rounded-full bg-[#28c840] hover:bg-[#28c840]/80 transition-colors group flex items-center justify-center"
        >
          {isMaximized ? (
            <Copy className="w-1.5 h-1.5 text-[#006500] opacity-0 group-hover:opacity-100" strokeWidth={3} />
          ) : (
            <Square className="w-1.5 h-1.5 text-[#006500] opacity-0 group-hover:opacity-100" strokeWidth={3} />
          )}
        </button>
        <button
          onClick={() => appWindow.close()}
          className="w-3 h-3 rounded-full bg-[#ff5f57] hover:bg-[#ff5f57]/80 transition-colors group flex items-center justify-center"
        >
          <X className="w-2 h-2 text-[#990000] opacity-0 group-hover:opacity-100" strokeWidth={3} />
        </button>
      </div>
    </header>
  );
}
