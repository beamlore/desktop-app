export interface BeamMPInfo {
  detected: boolean;
  launcherPath: string | null;
  version: string | null;
}

export interface BeamMPServer {
  name: string;
  players: number;
  maxPlayers: number;
  map: string;
  ip: string;
  port: number;
  official: boolean;
  owner: string;
  sdesc: string;
  modlist: string;
  pps: string;
}
