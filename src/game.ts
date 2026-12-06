import type { GameState } from './types';

export function getMaxHealthForRound(round: number): number {
  if (round === 1) return 2;
  if (round === 2) return 3;
  return 4; 
}

export function generateShellRatio() {
  const totalShells = Math.floor(Math.random() * 5) + 4; 
  const half = Math.floor(totalShells / 2);
  
  if (totalShells % 2 === 0) {
    return { live: half, blank: half };
  }
  if (Math.random() > 0.5) {
    return { live: half + 1, blank: half };
  } else {
    return { live: half, blank: half + 1 };
  }
}

export function createInitialState(): GameState {
  const maxHp = getMaxHealthForRound(1);
  const { live, blank } = generateShellRatio();
  
  return {
    round: 1,
    players: [
      { id: 0, name: 'PLAYER 1', hp: maxHp, maxHp: maxHp },
      { id: 1, name: 'PLAYER 2', hp: maxHp, maxHp: maxHp },
    ],
    currentPlayerIndex: 0,
    cuffedPlayerIndex: null,
    liveShells: live,
    blankShells: blank,
    roundOver: false,
    winnerIndex: null,
    log: [],
  };
}

export function applyShot(state: GameState, shot: { damage: number, self: boolean }): GameState {
  if (state.roundOver) return state;

  const s = structuredClone(state);
  const shooterIdx = s.currentPlayerIndex;
  const targetIdx = (shot.self ? shooterIdx : 1 - shooterIdx) as 0 | 1;
  const target = s.players[targetIdx];

  if (shot.damage > 0) {
    target.hp = Math.max(0, target.hp - shot.damage);
  } else if (shot.damage < 0) {
    target.hp = Math.min(target.maxHp, target.hp - shot.damage);
  }

  if (target.hp <= 0) {
    s.roundOver = true;
    s.winnerIndex = (1 - targetIdx) as 0 | 1;
    return s;
  }

  const nextIdx = (1 - shooterIdx) as 0 | 1;

  if ((shot.self && shot.damage === 0) || shot.damage < 0) {
    // Keep turn
  } else if (s.cuffedPlayerIndex === nextIdx) {
    s.cuffedPlayerIndex = null;
    s.log.push(`OPPONENT CUFFED. TURN SKIPPED.`);
  } else {
    s.currentPlayerIndex = nextIdx;
  }

  return s;
}

// NEW: Medicine Logic
export function applyMedicine(state: GameState): { newState: GameState, healed: boolean } {
  if (state.roundOver) return { newState: state, healed: false };

  const s = structuredClone(state);
  const p = s.players[s.currentPlayerIndex];
  
  // 50/50 chance
  const healed = Math.random() > 0.5;

  if (healed) {
    p.hp = Math.min(p.maxHp, p.hp + 2);
  } else {
    p.hp = Math.max(0, p.hp - 1);
  }

  if (p.hp <= 0) {
    s.roundOver = true;
    s.winnerIndex = (1 - s.currentPlayerIndex) as 0 | 1;
  }

  return { newState: s, healed };
}

export function startNextRound(state: GameState): GameState {
  const s = structuredClone(state);
  s.round += 1;
  const newMaxHp = getMaxHealthForRound(s.round);
  const { live, blank } = generateShellRatio();
  
  s.players.forEach(p => { p.maxHp = newMaxHp; p.hp = newMaxHp; });
  
  s.liveShells = live;
  s.blankShells = blank;
  s.roundOver = false;
  s.winnerIndex = null;
  s.currentPlayerIndex = (s.round % 2 === 0 ? 1 : 0) as 0 | 1; 
  s.cuffedPlayerIndex = null;
  s.log = [];
  
  return s;
}