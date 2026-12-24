import {
  Settings,
  FolderOpen,
  HardDrive,
  Package,
  CheckCircle,
  XCircle,
  Gauge,
  Globe,
  ExternalLink,
  Cpu,
} from "lucide-react";
import { useBeamNG } from "@/hooks";
import { useSettingsStore, useBeamMPStore, useBridgeStore } from "@/stores";
import { useEffect } from "react";
import { open } from "@tauri-apps/plugin-dialog";

export function SettingsPage() {
  const { beamngInfo, detected, activeVersion } = useBeamNG();
  const { openModsFolder, openBeamNGFolder } = useSettingsStore();
  const { info: beammpInfo, detectBeamMP, setLauncherPath } = useBeamMPStore();
  const {
    companionModInstalled,
    companionModVersion,
    showNoModWarning,
    checkCompanionMod,
    installCompanionMod,
    isInstalling: isInstallingCompanion,
  } = useBridgeStore();

  useEffect(() => {
    detectBeamMP();
    checkCompanionMod();
  }, [detectBeamMP, checkCompanionMod]);

  const handleBrowseBeamMP = async () => {
    const selected = await open({
      filters: [{ name: "Executable", extensions: ["exe"] }],
      multiple: false,
    });
    if (selected) {
      setLauncherPath(selected as string);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <header className="px-5 py-4 border-b border-border-subtle bg-bg-base/50 pt-10">
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{
              background: "linear-gradient(180deg, #1a1a1a 0%, #0d0d0d 100%)",
              boxShadow: "inset 0 2px 4px rgba(0,0,0,0.4), 0 1px 0 rgba(255,255,255,0.03)",
              border: "1px solid #333",
            }}
          >
            <Settings className="w-4 h-4 text-text-tertiary" strokeWidth={2} />
          </div>
          <div>
            <h1 className="text-[15px] font-bold text-text-primary tracking-tight">
              Settings
            </h1>
            <p className="text-[10px] text-text-muted mono uppercase tracking-wider">
              System Configuration
            </p>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-5">
        <div className="max-w-xl space-y-6">

          <section>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[10px] text-text-muted uppercase tracking-widest font-semibold">
                System Status
              </span>
              <div className="flex-1 h-px bg-border-subtle" />
            </div>

            <div
              className="rounded-lg p-4"
              style={{
                background: "linear-gradient(180deg, #1a1a1a 0%, #141414 100%)",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03), 0 2px 4px rgba(0,0,0,0.2)",
                border: "1px solid #2a2a2a",
              }}
            >
              <div className="flex items-center gap-4">
                <div
                  className={`w-12 h-12 rounded-lg flex items-center justify-center ${
                    detected ? "bg-success/10" : "bg-error/10"
                  }`}
                >
                  {detected ? (
                    <CheckCircle className="w-6 h-6 text-success" strokeWidth={1.5} />
                  ) : (
                    <XCircle className="w-6 h-6 text-error" strokeWidth={1.5} />
                  )}
                </div>

                <div className="flex-1">
                  <p className="text-[13px] font-semibold text-text-primary">
                    BeamNG.drive {detected ? "Detected" : "Not Found"}
                  </p>
                  <p className="text-[11px] text-text-muted mt-0.5">
                    {detected
                      ? "Game installation found and ready"
                      : "Make sure the game is installed and has been launched once"
                    }
                  </p>
                </div>

                {activeVersion && (
                  <div className="text-right">
                    <p className="text-[10px] text-text-muted uppercase tracking-wider">Version</p>
                    <p className="text-[14px] font-bold mono text-accent-500">{activeVersion}</p>
                  </div>
                )}
              </div>
            </div>
          </section>

          {detected && beamngInfo && (
            <section>
              <div className="flex items-center gap-2 mb-3">
                <span className="text-[10px] text-text-muted uppercase tracking-widest font-semibold">
                  Paths
                </span>
                <div className="flex-1 h-px bg-border-subtle" />
              </div>

              <div
                className="rounded-lg overflow-hidden"
                style={{
                  background: "linear-gradient(180deg, #1a1a1a 0%, #141414 100%)",
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03), 0 2px 4px rgba(0,0,0,0.2)",
                  border: "1px solid #2a2a2a",
                }}
              >
                {beamngInfo.basePath && (
                  <PathRow
                    icon={HardDrive}
                    label="Installation"
                    path={beamngInfo.basePath}
                    onOpen={() => openBeamNGFolder()}
                  />
                )}
                {beamngInfo.modsPath && (
                  <PathRow
                    icon={Package}
                    label="Mods Folder"
                    path={beamngInfo.modsPath}
                    onOpen={() => openModsFolder()}
                    isLast
                  />
                )}
              </div>
            </section>
          )}

          <section>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[10px] text-text-muted uppercase tracking-widest font-semibold">
                Companion Mod
              </span>
              <div className="flex-1 h-px bg-border-subtle" />
            </div>

            <div
              className="rounded-lg p-4"
              style={{
                background: "linear-gradient(180deg, #1a1a1a 0%, #141414 100%)",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03), 0 2px 4px rgba(0,0,0,0.2)",
                border: "1px solid #2a2a2a",
              }}
            >
              <div className="flex items-center gap-4">
                <div
                  className={`w-12 h-12 rounded-lg flex items-center justify-center shrink-0 ${
                    companionModInstalled ? "bg-success/10" : "bg-warning/10"
                  }`}
                >
                  {companionModInstalled ? (
                    <CheckCircle className="w-6 h-6 text-success" strokeWidth={1.5} />
                  ) : (
                    <Cpu className="w-6 h-6 text-warning" strokeWidth={1.5} />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-text-primary">
                    Beamlore Companion Mod {companionModInstalled ? "Installed" : "Not Installed"}
                  </p>
                  <p className="text-[11px] text-text-muted mt-0.5">
                    {companionModInstalled
                      ? `Version ${companionModVersion ?? "unknown"} active in BeamNG (In-Game Bridge & HUD Toasts)`
                      : "Enables in-game telemetry, map detection and HUD toast notifications"
                    }
                  </p>
                  {showNoModWarning && (
                    <p className="text-[10px] text-amber-400/90 mt-1">
                      BeamNG is running via process fallback — companion mod bridge is not connected.
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => {
                      installCompanionMod().catch(() => {});
                    }}
                    disabled={isInstallingCompanion || !detected}
                    className="px-3 py-2 rounded-md text-[11px] font-semibold text-accent-400 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    style={{
                      background: "linear-gradient(180deg, rgba(249,115,22,0.2) 0%, rgba(194,65,12,0.15) 100%)",
                      boxShadow: "0 0 8px rgba(249,115,22,0.15), inset 0 1px 0 rgba(255,255,255,0.1)",
                      border: "1px solid rgba(249,115,22,0.3)",
                    }}
                  >
                    {isInstallingCompanion
                      ? "Installing..."
                      : companionModInstalled
                      ? "Reinstall / Update"
                      : "Install Companion Mod"}
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[10px] text-text-muted uppercase tracking-widest font-semibold">
                Multiplayer (BeamMP)
              </span>
              <div className="flex-1 h-px bg-border-subtle" />
            </div>

            <div
              className="rounded-lg p-4"
              style={{
                background: "linear-gradient(180deg, #1a1a1a 0%, #141414 100%)",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03), 0 2px 4px rgba(0,0,0,0.2)",
                border: "1px solid #2a2a2a",
              }}
            >
              <div className="flex items-center gap-4">
                <div
                  className={`w-12 h-12 rounded-lg flex items-center justify-center ${
                    beammpInfo?.detected ? "bg-success/10" : "bg-warning/10"
                  }`}
                >
                  {beammpInfo?.detected ? (
                    <CheckCircle className="w-6 h-6 text-success" strokeWidth={1.5} />
                  ) : (
                    <Globe className="w-6 h-6 text-warning" strokeWidth={1.5} />
                  )}
                </div>

                <div className="flex-1">
                  <p className="text-[13px] font-semibold text-text-primary">
                    BeamMP Launcher {beammpInfo?.detected ? "Detected" : "Not Found"}
                  </p>
                  <p className="text-[11px] text-text-muted mt-0.5">
                    {beammpInfo?.detected
                      ? beammpInfo.launcherPath || "Launcher found"
                      : "Required for multiplayer - install from beammp.com"
                    }
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {!beammpInfo?.detected && (
                    <a
                      href="https://beammp.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 px-3 py-2 rounded-md text-[11px] font-semibold text-accent-400 transition-all"
                      style={{
                        background: "linear-gradient(180deg, rgba(249,115,22,0.2) 0%, rgba(194,65,12,0.15) 100%)",
                        boxShadow: "0 0 8px rgba(249,115,22,0.15), inset 0 1px 0 rgba(255,255,255,0.1)",
                        border: "1px solid rgba(249,115,22,0.3)",
                      }}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Get BeamMP
                    </a>
                  )}
                  <button
                    onClick={handleBrowseBeamMP}
                    className="px-3 py-2 rounded-md text-[11px] font-semibold text-text-secondary transition-all"
                    style={{
                      background: "linear-gradient(180deg, #1a1a1a 0%, #0d0d0d 100%)",
                      boxShadow: "inset 0 1px 2px rgba(0,0,0,0.3), 0 1px 0 rgba(255,255,255,0.03)",
                      border: "1px solid #333",
                    }}
                  >
                    Browse...
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[10px] text-text-muted uppercase tracking-widest font-semibold">
                About
              </span>
              <div className="flex-1 h-px bg-border-subtle" />
            </div>

            <div
              className="rounded-lg p-4"
              style={{
                background: "linear-gradient(180deg, #1a1a1a 0%, #141414 100%)",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03), 0 2px 4px rgba(0,0,0,0.2)",
                border: "1px solid #2a2a2a",
              }}
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-lg bg-accent-500/10 flex items-center justify-center">
                  <Gauge className="w-6 h-6 text-accent-500" strokeWidth={1.5} />
                </div>

                <div className="flex-1">
                  <p className="text-[13px] font-semibold text-text-primary">Beamlore</p>
                  <p className="text-[11px] text-text-muted mt-0.5">
                    BeamNG.drive Mod Manager
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-[10px] text-text-muted uppercase tracking-wider">Build</p>
                  <p className="text-[12px] font-medium mono text-text-tertiary">v0.1.0-beta</p>
                </div>
              </div>
            </div>
          </section>

        </div>
      </div>

      <div className="px-5 py-2.5 border-t border-border-subtle bg-bg-base flex items-center justify-between">
        <span className="text-[9px] text-text-muted mono uppercase tracking-wider">
          Configuration Panel
        </span>
        <span className="text-[9px] text-text-muted mono uppercase tracking-wider">
          BLM-CFG-{new Date().getFullYear()}
        </span>
      </div>
    </div>
  );
}

interface PathRowProps {
  icon: typeof HardDrive;
  label: string;
  path: string;
  onOpen: () => void;
  isLast?: boolean;
}

function PathRow({ icon: Icon, label, path, onOpen, isLast }: PathRowProps) {
  return (
    <div className={`flex items-center gap-3 px-4 py-3 ${!isLast ? "border-b border-border-subtle" : ""}`}>
      <div
        className="w-8 h-8 rounded-md flex items-center justify-center"
        style={{
          background: "linear-gradient(180deg, #1a1a1a 0%, #0d0d0d 100%)",
          boxShadow: "inset 0 1px 2px rgba(0,0,0,0.4), 0 1px 0 rgba(255,255,255,0.03)",
          border: "1px solid #333",
        }}
      >
        <Icon className="w-4 h-4 text-text-muted" strokeWidth={1.5} />
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-[11px] text-text-muted uppercase tracking-wider">{label}</p>
        <p className="text-[12px] text-text-secondary truncate mono">{path}</p>
      </div>

      <button
        onClick={onOpen}
        className="p-2 rounded-md text-text-muted hover:text-text-primary hover:bg-bg-elevated transition-colors"
        title="Open in Explorer"
      >
        <FolderOpen className="w-4 h-4" strokeWidth={1.5} />
      </button>
    </div>
  );
}
