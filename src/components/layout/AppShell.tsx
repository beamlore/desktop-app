import type { ReactNode } from "react";
import { DynamicIsland } from "./DynamicIsland";
import { Sidebar } from "./Sidebar";
import { useProfileStore } from "@/stores";
import { useBeamNG } from "@/hooks";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { profiles, activeProfileId, isGameRunning } = useProfileStore();
  const { detected } = useBeamNG();

  const activeProfile = profiles.find((p) => p.id === activeProfileId);

  return (
    <div className="h-screen w-screen overflow-hidden bg-bg-base relative">
      <div className="absolute left-0 top-0 bottom-0 w-[2px] bg-gradient-to-b from-accent-400 via-accent-600 to-accent-700/50 z-50" />

      <DynamicIsland
        detected={detected}
        isGameRunning={isGameRunning}
        activeProfileName={activeProfile?.name}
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
