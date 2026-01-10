export interface AppSettings {
  beamngPath: string | null;
  activeVersion: string | null;
  lastWindowState: WindowState | null;
}

export interface WindowState {
  width: number;
  height: number;
  x: number;
  y: number;
  maximized: boolean;
}
