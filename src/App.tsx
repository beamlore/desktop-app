import { ToastProvider } from "@/components/ui";
import { AppShell, DynamicIslandProvider, useIsland } from "@/components/layout";
import { ModDropZone } from "@/components/mod";
import { HomePage, ExplorePage, LibraryPage, ProfilesPage, MultiplayerPage, LogsPage, SettingsPage } from "@/pages";
import { useUIStore, useProfileStore, useAuthStore } from "@/stores";
import { useFileDrop } from "@/hooks";
import { useEffect } from "react";

function AuthInitializer() {
  const { checkSession } = useAuthStore();

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  return null;
}

function IslandStateConnector({ fileDrop }: { fileDrop: ReturnType<typeof useFileDrop> }) {
  const island = useIsland();
  const { isLaunching } = useProfileStore();
  const { isImporting, importStage, importComplete, importedCount, acknowledgeImport } = fileDrop;

  useEffect(() => {
    if (isLaunching) {
      island.setLaunching();
    } else {
      island.clearLaunching();
    }
  }, [isLaunching, island]);

  useEffect(() => {
    if (isImporting && !importComplete) {
      island.setImporting(importStage);
    }
  }, [isImporting, importStage, importComplete, island]);

  useEffect(() => {
    if (importComplete) {
      island.setImportComplete(importedCount, acknowledgeImport);
    }
  }, [importComplete, importedCount, acknowledgeImport, island]);

  return null;
}

function AppContent() {
  const { currentPage } = useUIStore();
  const island = useIsland();
  const fileDrop = useFileDrop();
  const { isImporting, importStage, importComplete, importedCount, acknowledgeImport } = fileDrop;

  const handleAcknowledge = () => {
    acknowledgeImport();
    island.acknowledgeImport();
  };

  return (
    <div className="relative h-full">
      {currentPage === "home" && <HomePage />}
      {currentPage === "explore" && <ExplorePage />}
      {currentPage === "library" && <LibraryPage />}
      {currentPage === "profiles" && <ProfilesPage />}
      {currentPage === "multiplayer" && <MultiplayerPage />}
      {currentPage === "logs" && <LogsPage />}
      {currentPage === "settings" && <SettingsPage />}

      <ModDropZone
        isImporting={isImporting}
        importStage={importStage}
        importComplete={importComplete}
        importedCount={importedCount}
        onAcknowledge={handleAcknowledge}
      />

      <IslandStateConnector fileDrop={fileDrop} />
    </div>
  );
}

function App() {
  return (
    <DynamicIslandProvider>
      <ToastProvider>
        <AuthInitializer />
        <AppShell>
          <AppContent />
        </AppShell>
      </ToastProvider>
    </DynamicIslandProvider>
  );
}

export default App;
