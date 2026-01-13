import { useEffect } from "react";
import {
  RefreshCw,
  Trash2,
  ExternalLink,
  FileText,
  Activity,
} from "lucide-react";
import { useLogStore } from "@/stores";
import { useBeamNG } from "@/hooks";
import { Button } from "@/components/ui";
import { useIsland } from "@/components/layout";
import { formatFileSize } from "@/lib/formatters";
import { openPath } from "@tauri-apps/plugin-opener";

export function LogsPage() {
  const { detected, activeVersion } = useBeamNG();
  const {
    appLogs,
    gameLogs,
    gameLogInfo,
    isLoadingApp,
    isLoadingGame,
    activeTab,
    setActiveTab,
    loadAppLogs,
    loadGameLogs,
    loadGameLogInfo,
    clearAppLogs,
    openGameLog,
  } = useLogStore();
  const island = useIsland();

  useEffect(() => {
    loadAppLogs();
  }, [loadAppLogs]);

  useEffect(() => {
    if (activeVersion) {
      loadGameLogs(activeVersion);
      loadGameLogInfo(activeVersion);
    }
  }, [activeVersion, loadGameLogs, loadGameLogInfo]);

  const handleRefresh = () => {
    if (activeTab === "app") {
      loadAppLogs();
    } else if (activeVersion) {
      loadGameLogs(activeVersion);
      loadGameLogInfo(activeVersion);
    }
  };

  const handleClearAppLogs = async () => {
    try {
      await clearAppLogs();
      island.showNotification("success", "Logs cleared");
    } catch {
      island.showNotification("error", "Failed to clear logs");
    }
  };

  const handleOpenGameLog = async () => {
    if (!activeVersion) return;
    try {
      const path = await openGameLog(activeVersion);
      await openPath(path);
    } catch {
      island.showNotification("error", "Failed to open log file");
    }
  };

  const logs = activeTab === "app" ? appLogs : gameLogs;
  const isLoading = activeTab === "app" ? isLoadingApp : isLoadingGame;

  const getLevelColor = (level: string) => {
    switch (level) {
      case "error":
        return "text-error";
      case "warning":
        return "text-warning";
      case "debug":
        return "text-text-tertiary";
      default:
        return "text-text-secondary";
    }
  };

  const getLevelBg = (level: string) => {
    switch (level) {
      case "error":
        return "bg-error/10";
      case "warning":
        return "bg-warning/10";
      default:
        return "bg-bg-elevated";
    }
  };

  return (
    <div className="flex flex-col h-full">
      <header className="flex items-center justify-between px-6 py-4 border-b border-border-subtle pt-10">
        <div className="flex items-center gap-3">
          <h1 className="text-[15px] font-semibold text-text-primary">Logs</h1>

          <div
            className="flex items-center rounded-lg p-0.5"
            style={{
              background: "linear-gradient(180deg, #1a1a1a 0%, #0d0d0d 100%)",
              boxShadow: "inset 0 2px 4px rgba(0,0,0,0.5), 0 1px 0 rgba(255,255,255,0.05)",
              border: "1px solid #333",
            }}
          >
            <button
              onClick={() => setActiveTab("app")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-all duration-150"
              style={{
                background: activeTab === "app"
                  ? "linear-gradient(180deg, #f97316 0%, #c2410c 100%)"
                  : "transparent",
                boxShadow: activeTab === "app"
                  ? "0 0 8px rgba(249,115,22,0.3), inset 0 1px 0 rgba(255,255,255,0.2)"
                  : "none",
                color: activeTab === "app" ? "white" : undefined,
              }}
            >
              <Activity className={`w-3.5 h-3.5 ${activeTab === "app" ? "text-white" : "text-text-muted"}`} strokeWidth={1.5} />
              <span className={activeTab === "app" ? "text-white" : "text-text-muted"}>Activity</span>
            </button>
            <button
              onClick={() => setActiveTab("game")}
              disabled={!activeVersion}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-all duration-150 disabled:opacity-40"
              style={{
                background: activeTab === "game"
                  ? "linear-gradient(180deg, #f97316 0%, #c2410c 100%)"
                  : "transparent",
                boxShadow: activeTab === "game"
                  ? "0 0 8px rgba(249,115,22,0.3), inset 0 1px 0 rgba(255,255,255,0.2)"
                  : "none",
                color: activeTab === "game" ? "white" : undefined,
              }}
            >
              <FileText className={`w-3.5 h-3.5 ${activeTab === "game" ? "text-white" : "text-text-muted"}`} strokeWidth={1.5} />
              <span className={activeTab === "game" ? "text-white" : "text-text-muted"}>Game Log</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === "app" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearAppLogs}
              disabled={appLogs.length === 0}
            >
              <Trash2 className="w-4 h-4" strokeWidth={1.5} />
              Clear
            </Button>
          )}
          {activeTab === "game" && gameLogInfo && (
            <Button variant="ghost" size="sm" onClick={handleOpenGameLog}>
              <ExternalLink className="w-4 h-4" strokeWidth={1.5} />
              Open File
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={handleRefresh}>
            <RefreshCw className="w-4 h-4" strokeWidth={1.5} />
            Refresh
          </Button>
        </div>
      </header>

      {activeTab === "game" && gameLogInfo && (
        <div className="px-6 py-2 bg-bg-base border-b border-border-subtle text-[12px] text-text-tertiary">
          {formatFileSize(gameLogInfo.size)} · Last modified{" "}
          {new Date(gameLogInfo.lastModified * 1000).toLocaleString()}
        </div>
      )}

      <div className="flex-1 overflow-y-auto">
        {!detected || !activeVersion ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <p className="text-[14px] text-text-primary font-medium">
                {!detected ? "BeamNG.drive not found" : "Select a version"}
              </p>
              <p className="text-[13px] text-text-tertiary mt-1.5">
                {!detected
                  ? "Make sure the game is installed"
                  : "Choose a BeamNG version from the sidebar"}
              </p>
            </div>
          </div>
        ) : isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="flex items-center gap-2.5 text-text-tertiary">
              <div className="w-4 h-4 border-2 border-bg-muted border-t-text-tertiary rounded-full animate-spin" />
              <span className="text-[13px]">Loading logs...</span>
            </div>
          </div>
        ) : logs.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-bg-elevated flex items-center justify-center">
                <FileText
                  className="w-6 h-6 text-text-tertiary"
                  strokeWidth={1.5}
                />
              </div>
              <p className="text-[14px] text-text-primary font-medium">
                No logs
              </p>
              <p className="text-[13px] text-text-tertiary mt-1.5">
                {activeTab === "app"
                  ? "Activity will appear here"
                  : "No game log found"}
              </p>
            </div>
          </div>
        ) : (
          <div className="font-mono text-[12px]">
            {logs.map((log) => (
              <div
                key={log.id}
                className={`flex items-start gap-3 px-6 py-2 border-b border-border-subtle hover:bg-bg-elevated/30 ${getLevelBg(log.level)}`}
              >
                <span
                  className={`shrink-0 uppercase text-[10px] font-semibold w-14 ${getLevelColor(log.level)}`}
                >
                  {log.level}
                </span>
                <span className="flex-1 text-text-secondary break-all whitespace-pre-wrap">
                  {log.message}
                </span>
                {log.timestamp > 0 && (
                  <span className="shrink-0 text-text-tertiary">
                    {new Date(log.timestamp * 1000).toLocaleTimeString()}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
