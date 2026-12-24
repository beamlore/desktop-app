import { useEffect, useRef, type ReactNode } from "react";
import { DynamicIsland } from "./DynamicIsland";
import { Sidebar } from "./Sidebar";
import { useProfileStore, useBridgeStore } from "@/stores";
import { useBeamNG } from "@/hooks";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { profiles, activeProfileId } = useProfileStore();
  const { detected } = useBeamNG();
  const { gameStatus, isGameRunning, detectionSource, showNoModWarning, startPolling, stopPolling, sendToast, ensureCompanionMod } = useBridgeStore();
  const lastLevelLoaded = useRef(false);

  const activeProfile = profiles.find((p) => p.id === activeProfileId);

  useEffect(() => {
    startPolling();
    return () => stopPolling();
  }, [startPolling, stopPolling]);

  useEffect(() => {
    if (detected) {
      ensureCompanionMod();
    }
  }, [detected, ensureCompanionMod]);

  const mapName = gameStatus?.level?.isLoaded ? gameStatus.level.name : null;
  const vehicleName = gameStatus?.vehicle?.name ?? null;
  const multiplayer = gameStatus?.multiplayer ?? null;
  const levelLoaded = gameStatus?.level?.isLoaded ?? false;

  useEffect(() => {
    if (levelLoaded && !lastLevelLoaded.current) {
      sendToast({
        title: "Beamlore",
        message: "Thanks for using Beamlore!",
        icon: "info",
        duration: 5000,
      });
    }
    lastLevelLoaded.current = levelLoaded;
  }, [levelLoaded, sendToast]);

  return (
    <div className="h-screen w-screen overflow-hidden bg-bg-base relative">
      <div className="absolute left-0 top-0 bottom-0 w-[2px] bg-gradient-to-b from-accent-400 via-accent-600 to-accent-700/50 z-50" />

      <DynamicIsland
        detected={detected}
        isGameRunning={isGameRunning}
        detectionSource={detectionSource}
        showNoModWarning={showNoModWarning}
        activeProfileName={activeProfile?.name}
        mapName={mapName}
        vehicleName={vehicleName}
        multiplayer={multiplayer}
      />

      <div className="flex h-full overflow-hidden">
        <Sidebar />
        <main className="flex-1 h-full overflow-hidden bg-bg-surface">
          {children}
        </main>
      </div>
    </div>
  );
}
