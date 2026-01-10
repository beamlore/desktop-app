import { useEffect } from "react";
import { useSettingsStore } from "@/stores";

export function useBeamNG() {
  const { beamngInfo, isDetecting, error, detectBeamNG, setActiveVersion } =
    useSettingsStore();

  useEffect(() => {
    if (!beamngInfo && !isDetecting) {
      detectBeamNG();
    }
  }, [beamngInfo, isDetecting, detectBeamNG]);

  return {
    beamngInfo,
    isDetecting,
    error,
    setActiveVersion,
    activeVersion: beamngInfo?.activeVersion ?? null,
    versions: beamngInfo?.versions ?? [],
    detected: beamngInfo?.detected ?? false,
  };
}
