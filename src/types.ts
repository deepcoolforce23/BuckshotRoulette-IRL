export interface Player {
  id: number;
  name: string;
  hp: number;
  maxHp: number;
}

export interface GameState {
  round: number;
  players: [Player, Player];
  currentPlayerIndex: 0 | 1;
  cuffedPlayerIndex: 0 | 1 | null;
  liveShells: number;
  blankShells: number;
  roundOver: boolean;
  winnerIndex: 0 | 1 | null;
  log: string[];
}

export interface ShotEvent {
  damage: number;
  self: boolean;
}

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export type ESP32Incoming =
  | { type: 'shot'; damage: number; self: boolean }
  | { type: 'empty' }
  | { type: 'use_medicine' }
  | { type: 'use_inverter' }
  | { type: 'use_burner_phone' }
  | { type: 'pump_shotgun' };

export type PhoneOutgoing =
  | { type: 'load'; live: number; blank: number };