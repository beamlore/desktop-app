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

export interface GameStatus {
  connected: boolean;
  timestamp: number;
  gameState: "menu" | "playing" | "loading" | "paused" | null;
  level: LevelInfo | null;
  vehicle: VehicleInfo | null;
}

export interface ToastCommand {
  title: string;
  message: string;
  icon?: "success" | "error" | "info" | "warning";
  duration?: number;
}
