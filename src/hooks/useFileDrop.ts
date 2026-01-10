import { useEffect, useState, useCallback, useRef } from "react";
import { listen } from "@tauri-apps/api/event";
import { useLibraryStore } from "@/stores";
import { useIsland } from "@/components/layout";

interface FileDropPayload {
  paths: string[];
  position: { x: number; y: number };
}

export function useFileDrop() {
  const [isDragging, setIsDragging] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importStage, setImportStage] = useState("");
  const [importComplete, setImportComplete] = useState(false);
  const [importedCount, setImportedCount] = useState(0);
  const { importMod: importToLibrary } = useLibraryStore();
  const island = useIsland();
  const errorCountRef = useRef(0);

  // Use ref for island to avoid re-creating listeners when context changes
  const islandRef = useRef(island);
  islandRef.current = island;

  const acknowledgeImport = useCallback(() => {
    setImportComplete(false);
    setIsImporting(false);
    setImportedCount(0);
    errorCountRef.current = 0;
  }, []);

  const handleFileDrop = useCallback(
    async (paths: string[]) => {
      const zipFiles = paths.filter((p) => p.toLowerCase().endsWith(".zip"));

      if (zipFiles.length === 0) {
        islandRef.current.showNotification("error", "Please drop .zip mod files");
        return;
      }

      // Show pit stop animation
      setIsImporting(true);
      errorCountRef.current = 0;
      const startTime = Date.now();
      const MIN_ANIMATION_TIME = 2500; // Minimum 2.5 seconds of pit stop animation

      // Import all files to library
      let imported = 0;
      for (let i = 0; i < zipFiles.length; i++) {
        const filePath = zipFiles[i];
        const fileName = filePath.split(/[/\\]/).pop() || "mod";
        setImportStage(`Installing ${fileName}... (${i + 1}/${zipFiles.length})`);

        try {
          await importToLibrary(filePath);
          imported++;
        } catch (error) {
          errorCountRef.current++;
          // Store error message but don't show yet - will show after completion
          console.error(`Failed to import ${filePath}:`, error);
        }
      }

      // Ensure minimum animation time for the pit stop feel
      const elapsed = Date.now() - startTime;
      if (elapsed < MIN_ANIMATION_TIME) {
        setImportStage("Tightening bolts...");
        await new Promise((r) => setTimeout(r, (MIN_ANIMATION_TIME - elapsed) / 2));
        setImportStage("Final checks...");
        await new Promise((r) => setTimeout(r, (MIN_ANIMATION_TIME - elapsed) / 2));
      }

      // Show completion state with GO button
      setImportStage("Pit complete!");
      setImportedCount(imported);
      setImportComplete(true);
    },
    [importToLibrary]
  );

  useEffect(() => {
    let unlistenDrop: (() => void) | undefined;
    let unlistenHover: (() => void) | undefined;
    let unlistenCancel: (() => void) | undefined;

    const setup = async () => {
      unlistenHover = await listen<FileDropPayload>(
        "tauri://drag-over",
        () => {
          setIsDragging(true);
          islandRef.current.setDragging(true);
        }
      );

      unlistenCancel = await listen("tauri://drag-leave", () => {
        setIsDragging(false);
        islandRef.current.setDragging(false);
      });

      unlistenDrop = await listen<FileDropPayload>(
        "tauri://drag-drop",
        (event) => {
          setIsDragging(false);
          islandRef.current.setDragging(false);
          handleFileDrop(event.payload.paths);
        }
      );
    };

    setup();

    return () => {
      unlistenDrop?.();
      unlistenHover?.();
      unlistenCancel?.();
    };
  }, [handleFileDrop]);

  return {
    isDragging,
    isImporting,
    importStage,
    importComplete,
    importedCount,
    acknowledgeImport,
  };
}
