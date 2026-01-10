export interface LogEntry {
  id: string;
  timestamp: number;
  level: LogLevel;
  source: LogSource;
  message: string;
  details?: string;
}

export type LogLevel = "info" | "warning" | "error" | "debug";
export type LogSource = "app" | "game";

export interface GameLogInfo {
  path: string;
  size: number;
  lastModified: number;
}
