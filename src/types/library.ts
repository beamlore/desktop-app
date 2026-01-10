import type { ModType } from "./mod";

/** Source of a mod in the library */
export type ModSource = "local" | "registry";

/** A mod stored in Beamlore's central library */
export interface LibraryMod {
  id: string;
  name: string;
  fileName: string;
  size: number;
  modType: ModType;
  dateAdded: number;
  dateModified: number;
  /** Where this mod came from */
  source: ModSource;
  /** ID of the mod in the registry (if downloaded from registry) */
  registryModId?: string;
  /** Slug of the mod in the registry (for linking back) */
  registrySlug?: string;
}

/** The entire library data */
export interface LibraryData {
  mods: LibraryMod[];
}

/** A mod reference in a profile (references library mod by ID) */
export interface ProfileMod {
  modId: string;
  enabled: boolean;
}

/** A profile that contains a set of mods */
export interface Profile {
  id: string;
  name: string;
  icon: string | null;
  mods: ProfileMod[];
  createdAt: number;
  updatedAt: number;
  lastPlayed: number | null;
}

/** All profiles data */
export interface ProfilesData {
  profiles: Profile[];
  activeProfileId: string | null;
}

/** Export format for .beamlore files */
export interface BeamloreExport {
  version: string;
  exportType: "profile" | "fullBackup";
  profile: Profile | null;
  libraryMods: LibraryMod[];
  createdAt: number;
}
