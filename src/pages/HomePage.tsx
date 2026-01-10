import { ChevronRight, Settings, Zap, Globe } from "lucide-react";
import { useProfileStore, useLibraryStore, useUIStore, useBeamMPStore } from "@/stores";
import { useBeamNG } from "@/hooks";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { EngineStartButton } from "@/components/ui";

export function HomePage() {
  const {
    profiles,
    activeProfileId,
    loadProfiles,
    launchBeamNG,
    isLaunching,
    isGameRunning,
    checkGameRunning,
  } = useProfileStore();
  const { mods: libraryMods, loadLibrary } = useLibraryStore();
  const { setPage } = useUIStore();
  const { detected, activeVersion } = useBeamNG();
  const { info: beammpInfo, detectBeamMP, launchMultiplayer, isLaunching: isLaunchingMP } = useBeamMPStore();
  const [multiplayerMode, setMultiplayerMode] = useState(false);

  const activeProfile = profiles.find((p) => p.id === activeProfileId);
  const beammpDetected = beammpInfo?.detected ?? false;

  useEffect(() => {
    loadProfiles();
    loadLibrary();
    checkGameRunning();
    detectBeamMP();
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      checkGameRunning();
    }, 3000);
    return () => clearInterval(interval);
  }, [checkGameRunning]);

  const handleLaunch = async () => {
    if (!activeProfile || !activeVersion || isGameRunning) return;
    if (multiplayerMode && beammpDetected) {
      await launchMultiplayer(activeProfile.id, activeVersion);
    } else {
      await launchBeamNG(activeProfile.id, activeVersion);
    }
  };

  const currentlyLaunching = isLaunching || isLaunchingMP;

  const enabledModsCount =
    activeProfile?.mods.filter((m) => m.enabled).length ?? 0;
  const totalModsCount = activeProfile?.mods.length ?? 0;

  if (!detected) {
    return (
      <div className="flex items-center justify-center h-full carbon-fiber">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center max-w-sm p-8 metal-panel rounded-lg"
        >
          <div className="w-16 h-16 mx-auto mb-5 rounded-full bg-bg-base flex items-center justify-center border border-border-subtle shadow-inner">
            <Settings className="w-8 h-8 text-text-muted" strokeWidth={1.5} />
          </div>
          <p className="text-[16px] text-text-primary font-bold tracking-tight">
            BeamNG.drive Not Found
          </p>
          <p className="text-[12px] text-text-tertiary mt-3 leading-relaxed">
            Make sure the game is installed and has been launched at least once.
          </p>
          <button
            onClick={() => setPage("settings")}
            className="mt-6 px-5 py-2.5 rounded-md bg-bg-base text-[12px] text-text-secondary hover:text-text-primary border border-border-subtle hover:border-border-default transition-all duration-150 press-effect"
          >
            Open Settings
          </button>
        </motion.div>
      </div>
    );
  }

  const revState = isGameRunning
    ? "rev-bg-active"
    : detected
      ? "rev-bg-idle"
      : "";

  return (
    <div className={`flex flex-col h-full rev-bg ${revState}`}>
      <div className="flex-1 flex items-center justify-center relative overflow-hidden">
        <div className="absolute inset-0 carbon-fiber opacity-50" />

        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(0,0,0,0.4)_100%)]" />

        <div className="relative z-10 flex flex-col items-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1, type: "spring", stiffness: 200 }}
            className="flex flex-col items-center"
          >
            {beammpDetected && (
              <motion.button
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                onClick={() => setMultiplayerMode(!multiplayerMode)}
                className={`mb-6 flex items-center gap-2 px-4 py-2 rounded-full border transition-all duration-200 ${
                  multiplayerMode
                    ? "bg-accent-500/20 border-accent-500 text-accent-400"
                    : "bg-bg-base/50 border-border-subtle text-text-muted hover:text-text-secondary hover:border-border-default"
                }`}
              >
                <Globe className="w-4 h-4" strokeWidth={1.5} />
                <span className="text-[11px] font-semibold uppercase tracking-wider">
                  {multiplayerMode ? "Multiplayer" : "Singleplayer"}
                </span>
                <div
                  className={`w-8 h-4 rounded-full relative transition-colors ${
                    multiplayerMode ? "bg-accent-500" : "bg-bg-elevated"
                  }`}
                >
                  <div
                    className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-all ${
                      multiplayerMode ? "left-4" : "left-0.5"
                    }`}
                  />
                </div>
              </motion.button>
            )}

            <EngineStartButton
              onClick={handleLaunch}
              disabled={!activeProfile || !activeVersion}
              isLaunching={currentlyLaunching}
              isRunning={isGameRunning}
              size="lg"
            />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mt-10 w-80"
          >
            <button
              onClick={() => setPage("profiles")}
              className="w-full group"
            >
              <div className="metal-panel rounded-lg p-4 hover:border-accent-600/50 transition-all duration-200">
                <div className="flex items-center gap-4">
                  {activeProfile ? (
                    <>
                      <div className="w-12 h-12 rounded-md bg-bg-base border border-border-subtle flex items-center justify-center text-xl shadow-inner">
                        {activeProfile.icon ||
                          activeProfile.name[0]?.toUpperCase()}
                      </div>
                      <div className="flex-1 text-left">
                        <div className="flex items-center gap-2">
                          <p className="text-[14px] font-bold text-text-primary tracking-tight">
                            {activeProfile.name}
                          </p>
                          {isGameRunning && (
                            <span className="px-1.5 py-0.5 rounded text-[8px] font-bold uppercase bg-success/20 text-success tracking-wider">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-text-tertiary mt-1 mono">
                          {enabledModsCount}/{totalModsCount} mods enabled
                        </p>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="w-12 h-12 rounded-md bg-bg-base border border-border-subtle flex items-center justify-center shadow-inner">
                        <Zap
                          className="w-5 h-5 text-text-muted"
                          strokeWidth={1.5}
                        />
                      </div>
                      <div className="flex-1 text-left">
                        <p className="text-[14px] font-medium text-text-secondary">
                          No Profile Selected
                        </p>
                        <p className="text-[11px] text-text-tertiary mt-1">
                          Click to create or select
                        </p>
                      </div>
                    </>
                  )}
                  <ChevronRight
                    className="w-5 h-5 text-text-muted group-hover:text-accent-500 group-hover:translate-x-0.5 transition-all duration-200"
                    strokeWidth={1.5}
                  />
                </div>
              </div>
            </button>
          </motion.div>
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="px-6 py-4 border-t border-border-subtle bg-bg-base/80 backdrop-blur-sm"
      >
        <div className="flex items-center justify-center gap-8">
          <button
            onClick={() => setPage("library")}
            className="flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-bg-elevated/50 transition-colors"
          >
            <span className="text-[24px] font-bold mono text-dash-400">{libraryMods.length}</span>
            <span className="text-[10px] font-semibold uppercase tracking-widest text-text-muted">Library</span>
          </button>

          <div className="w-px h-6 bg-border-subtle" />

          <button
            onClick={() => setPage("profiles")}
            className="flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-bg-elevated/50 transition-colors"
          >
            <span className="text-[24px] font-bold mono text-accent-400">{profiles.length}</span>
            <span className="text-[10px] font-semibold uppercase tracking-widest text-text-muted">Profiles</span>
          </button>

          <div className="w-px h-6 bg-border-subtle" />

          <div className="flex items-center gap-3 px-4 py-2">
            <span className="text-[24px] font-bold mono text-success">{enabledModsCount}</span>
            <span className="text-[10px] font-semibold uppercase tracking-widest text-text-muted">Active</span>
          </div>
        </div>
      </motion.div>

      <div className="px-6 py-2.5 border-t border-border-subtle bg-bg-base flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-text-tertiary mono uppercase tracking-wider">
              Game ver. {activeVersion || "No version"}
            </span>
          </div>
        </div>
        <div className="part-number">
          BLM-v{new Date().getFullYear()}-0.0.0-beta-1
        </div>
      </div>
    </div>
  );
}
