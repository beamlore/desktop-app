export interface LevelInfo {
  name: string | null;
  id: string | null;
  isLoaded: boolean;
}

export interface VehicleInfo {
  name: string | null;
  id: string | null;
  partConfig: string | null;
}

export interface MultiplayerInfo {
  isOnline: boolean;
  isConnecting: boolean;
  beammpLoaded: boolean;
  launcherConnected: boolean;
  serverName: string | null;
  serverIp: string | null;
  serverPort: number | null;
  players: number | null;
  maxPlayers: number | null;
  ping: number | null;
}

export type GameDetectionSource = "none" | "bridge" | "process";

export interface GameStatus {
  connected: boolean;
  timestamp: number;
  gameState: "menu" | "playing" | "loading" | "paused" | null;
  level: LevelInfo | null;
  vehicle: VehicleInfo | null;
  multiplayer?: MultiplayerInfo | null;
}

export interface ToastCommand {
  title: string;
  message: string;
  icon?: "success" | "error" | "info" | "warning";
  duration?: number;
}
