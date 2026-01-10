export interface ModInfo {
  id: string;
  name: string;
  fileName: string;
  path: string;
  size: number;
  enabled: boolean;
  dateAdded: number;
  dateModified: number;
  modType: ModType;
}

export interface ModPreview {
  name: string;
  fileName: string;
  size: number;
  contents: string[];
  modType: ModType;
  hasConflict: boolean;
  existingMod: ModInfo | null;
}

export type ModType = "vehicle" | "map" | "ui" | "sound" | "mixed" | "unknown";
