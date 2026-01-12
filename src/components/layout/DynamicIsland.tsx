import { useState, useEffect, createContext, useContext, useCallback, useMemo, type ReactNode } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { motion, AnimatePresence } from "framer-motion";
import { Minus, Square, X, Copy, CheckCircle, AlertCircle, Zap, Upload } from "lucide-react";
import { cn } from "@/lib/cn";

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
  activeProfileName?: string;
  mapName?: string | null;
  vehicleName?: string | null;
}

export function DynamicIsland({ detected, isGameRunning, mapName, vehicleName }: DynamicIslandProps) {
  const [isMaximized, setIsMaximized] = useState(false);
  const appWindow = getCurrentWindow();
  const island = useIsland();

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

  const handleMouseDown = async (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    await appWindow.startDragging();
  };

  const handleDoubleClick = async (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    await appWindow.toggleMaximize();
  };

  const isExpanded = island.state !== "idle";
  const isDragging = island.state === "dragging";

  const hasGameInfo = isGameRunning && (mapName || vehicleName);

  const getIslandDimensions = () => {
    switch (island.state) {
      case "dragging":
        return { width: 280, height: 80 };
      case "notification":
        return { width: 320, height: 40 };
      case "launching":
      case "importing":
        return { width: 200, height: 40 };
      default:
        return { width: hasGameInfo ? 220 : 120, height: 32 };
    }
  };

  const dimensions = getIslandDimensions();

  return (
    <header
      className="absolute top-0 left-0 right-0 h-10 flex items-center justify-between select-none z-50"
      onMouseDown={handleMouseDown}
      onDoubleClick={handleDoubleClick}
    >
      <div className="w-20" />

      <div className="absolute -translate-x-1/2 top-1.5" style={{ left: 'calc(50% + 32px)' }}>
        <motion.div
          className="relative flex items-center justify-center"
          style={{
            background: "#000",
            borderRadius: 50,
            boxShadow: "0 2px 10px rgba(0,0,0,0.4)",
          }}
          animate={{
            width: dimensions.width,
            height: dimensions.height,
          }}
          transition={{
            type: "spring",
            stiffness: 500,
            damping: 35,
            mass: 0.8,
          }}
        >
          <motion.div
            className="absolute left-2 flex items-center justify-center"
            animate={{
              opacity: isDragging ? 0 : 1,
              scale: isExpanded ? 0.9 : 1,
            }}
            transition={{ duration: 0.2 }}
          >
            <div
              className={cn(
                "w-2 h-2 rounded-full",
                isGameRunning
                  ? "bg-green-500"
                  : detected
                  ? "bg-accent-500"
                  : "bg-zinc-600"
              )}
              style={{
                boxShadow: isGameRunning
                  ? "0 0 6px rgba(34, 197, 94, 0.8)"
                  : detected
                  ? "0 0 6px rgba(249, 115, 22, 0.6)"
                  : "none",
              }}
            />
          </motion.div>

          <AnimatePresence mode="wait">
            {island.state === "idle" && (
              <motion.div
                key="idle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="flex items-center justify-center gap-2 px-2"
              >
                {hasGameInfo ? (
                  <>
                    <span className="text-[10px] font-medium text-zinc-200 truncate max-w-24">
                      {mapName || "In Game"}
                    </span>
                    {vehicleName && (
                      <>
                        <span className="text-zinc-600 text-[10px]">|</span>
                        <span className="text-[10px] text-zinc-400 truncate max-w-20">
                          {vehicleName}
                        </span>
                      </>
                    )}
                  </>
                ) : (
                  <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">
                    {isGameRunning ? "Live" : detected ? "Ready" : "Offline"}
                  </span>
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
