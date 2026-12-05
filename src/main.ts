import './style.css';
import type { GameState, ConnectionStatus } from './types';
import { ESP32Connection } from './esp32';
import { createInitialState, applyShot, startNextRound, generateShellRatio } from './game';

const app = document.querySelector<HTMLDivElement>('#app')!;

let state: GameState = createInitialState();
let esp32: ESP32Connection | null = null;
let status: ConnectionStatus = 'disconnected';
let showSettings = false;
let currentView: 'lives' | 'shells' | 'blank' = 'blank';
let showWinnerScreen = false;
let isTransitioning = false;
let revealedShells: string[] = [];

// ==========================================
// AUDIO ENGINE
// ==========================================
const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();

const sfx = {
  shutdown: new Audio('/sounds/round_indicator_shutdown.ogg'),
  healthBootup: new Audio('/sounds/health_counter_bootup.ogg'),
  loadShell: new Audio('/sounds/load_single_shell.ogg'),
  winner: new Audio('/sounds/winner.ogg'),
  liveShot: new Audio('/sounds/live.ogg'),
  blankShot: new Audio('/sounds/blank.ogg'),
  holdShotgun: new Audio('/sounds/gun_foley1.ogg'),
  rackShotgun: new Audio('/sounds/rack_shotgun.ogg'),
  healSound: new Audio('/sounds/health counter confirmation.ogg') 
};

function playSound(audio: HTMLAudioElement) {
  audio.currentTime = 0;
  audio.play().catch(e => console.warn('Audio play failed:', e));
}

function playSoundPitchShifted(audio: HTMLAudioElement, pitchMultiplier: number) {
  audio.currentTime = 0;
  audio.preservesPitch = false;
  (audio as any).mozPreservesPitch = false;
  (audio as any).webkitPreservesPitch = false;
  audio.playbackRate = pitchMultiplier; 
  audio.play().catch(e => console.warn('Audio play failed:', e));
}

function playSoundAsync(audio: HTMLAudioElement): Promise<void> {
  return new Promise(resolve => {
    audio.currentTime = 0;
    audio.onended = () => resolve();
    audio.onerror = () => resolve();
    audio.play().catch(() => resolve());
  });
}

const delay = (ms: number) => new Promise(res => setTimeout(res, ms));

// ==========================================
// GAME LOGIC & VIEW SWITCHING
// ==========================================

function setStatus(s: ConnectionStatus) {
  status = s;
  render();
}

async function showShellsSequence() {
  if (isTransitioning) return;
  isTransitioning = true;

  currentView = 'blank';
  render();
  playSound(sfx.shutdown);
  await delay(1000); 

  revealedShells = [];

  const shellsToLoad = [
    ...Array(state.liveShells).fill('live'),
    ...Array(state.blankShells).fill('blank')
  ];
  for (let i = shellsToLoad.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shellsToLoad[i], shellsToLoad[j]] = [shellsToLoad[j], shellsToLoad[i]];
  }

  currentView = 'shells';
  render();

  await delay(800); 
  
  // THIS WILL SAFELY IGNORE IF NOT CONNECTED
  if (esp32) esp32.sendLoadData(state.liveShells, state.blankShells);

  for (const shell of shellsToLoad) {
    revealedShells.push(
      shell === 'live' 
        ? '<img src="/images/shell_live.png" class="shell-img" />' 
        : '<img src="/images/shell_blank.png" class="shell-img" />'
    );
    render(); 
    await playSoundAsync(sfx.loadShell);
    await delay(250); 
  }

  render();

  await playSoundAsync(sfx.holdShotgun);
  await playSoundAsync(sfx.rackShotgun);

  await delay(2000);

  currentView = 'blank';
  render();
  playSound(sfx.shutdown);
  await delay(1000);

  currentView = 'lives';
  isTransitioning = false;
  render();
  playSound(sfx.healthBootup);
}

function handleShot(shot: { damage: number, self: boolean }) {
  state = applyShot(state, shot);
  
  if (shot.damage < 0) {
    playSoundPitchShifted(sfx.healSound, 0.6); 
    if (navigator.vibrate) navigator.vibrate([50, 50, 50]);
  } else if (shot.damage > 0) {
    playSound(sfx.liveShot);
    if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
  } else {
    playSound(sfx.blankShot);
    if (navigator.vibrate) navigator.vibrate(50);
  }

  render();

  if (state.roundOver) {
    (async () => {
      await delay(2000); 
      
      currentView = 'blank';
      render();
      playSound(sfx.shutdown);
      await delay(1000);

      showWinnerScreen = true;
      currentView = 'lives';
      render();
      playSound(sfx.winner);

      await delay(3000);

      sfx.winner.pause();
      sfx.winner.currentTime = 0;

      showWinnerScreen = false;
      state = startNextRound(state);
      showShellsSequence();
    })();
  }
}

function handleEmptyGun() {
  const { live, blank } = generateShellRatio();
  state.liveShells = live;
  state.blankShells = blank;
  showShellsSequence();
}

function handleCuff() {
  state.cuffedPlayerIndex = (1 - state.currentPlayerIndex) as 0 | 1;
  render();
}

function render() {
  if (currentView === 'blank') {
    app.innerHTML = '';
    return;
  }

  // --- LIVES SCREEN ---
  const renderPlayerLives = (p: typeof state.players[0], isPlayer1: boolean, isActive: boolean) => {
    const emptyCount = p.maxHp - p.hp;
    const LIFE_CHAR = '⚡︎'; 
    
    const emptyHtml = Array.from({ length: emptyCount }, () => `<span class="empty">${LIFE_CHAR}</span>`).join('');
    const filledHtml = Array.from({ length: p.hp }, () => `<span class="filled">${LIFE_CHAR}</span>`).join('');
    const cuffIcon = state.cuffedPlayerIndex === p.id ? ' ⛓️' : '';

    return `
      <div class="player-block ${isPlayer1 ? 'p1' : 'p2'} ${isActive && !state.roundOver ? 'active' : ''}">
        <div class="player-name">${p.name}${cuffIcon}</div>
        <div class="hp-bar">
          ${isPlayer1 ? emptyHtml + filledHtml : filledHtml + emptyHtml}
        </div>
      </div>
    `;
  };

  const livesHTML = `
    <div class="view-lives">
      ${renderPlayerLives(state.players[0], true, state.currentPlayerIndex === 0)}
      <div class="center-divider"></div>
      ${renderPlayerLives(state.players[1], false, state.currentPlayerIndex === 1)}
    </div>
  `;

  const shellsHTML = `
    <div class="view-shells">
      <div class="shells-typed-area">
        ${revealedShells.join('')}
      </div>
    </div>
  `;

  // UI STATUS TEXT LOGIC
  let statusText = 'SEARCHING...';
  if (status === 'connected') statusText = 'ONLINE';
  if (status === 'error') statusText = 'OFFLINE';

  app.innerHTML = `
    <div class="app">
      <header>
        <span>ROUND ${state.round}</span>
        <button id="toggle-settings" class="secondary" style="border:none; padding:0; font-size:20px; color: ${status === 'connected' ? 'var(--green)' : 'var(--dim-green)'};">
          ${statusText} ⚙
        </button>
      </header>

      ${currentView === 'shells' ? shellsHTML : livesHTML}

      <div class="settings-panel ${showSettings ? 'visible' : ''}">
        <input id="ws-url" type="text" value="${localStorage.getItem('wsUrl') || 'ws://192.168.4.1:81'}" />
        <button id="connect" class="secondary" style="margin-top: 8px; width: 100%;">CONNECT</button>
        
        <div style="display: flex; gap: 4px; margin-top: 8px; flex-wrap: wrap;">
          <button data-test="live-self" style="flex:1; font-size:16px;">LIVE-S</button>
          <button data-test="blank-self" style="flex:1; font-size:16px;">BLNK-S</button>
          <button data-test="live-other" style="flex:1; font-size:16px;">LIVE-O</button>
          <button data-test="blank-other" style="flex:1; font-size:16px;">BLNK-O</button>
          <button data-test="heal-self" style="flex:1; font-size:16px; border-color: #4a6a4a; color: #4a6a4a;">HEAL-S</button>
          <button data-test="cuff-op" style="flex:1; font-size:16px; border-color: #888; color: #888;">CUFF-OP</button>
        </div>
      </div>

      ${showWinnerScreen && state.winnerIndex !== null ? `
        <div class="winner-screen" id="winner-screen">
          <div class="winner-text">
            ${state.players[state.winnerIndex].name}<br>WINS
          </div>
        </div>
      ` : ''}
    </div>
  `;

  document.querySelector('#toggle-settings')?.addEventListener('click', () => {
    showSettings = !showSettings;
    render();
  });

  document.querySelector('#connect')?.addEventListener('click', () => {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    playSound(sfx.blankShot);
    
    const url = document.querySelector<HTMLInputElement>('#ws-url')!.value.trim();
    localStorage.setItem('wsUrl', url);
    
    if (esp32) esp32.disconnect();
    
    esp32 = new ESP32Connection(url, handleShot, setStatus, handleEmptyGun);
    esp32.connect();
    esp32.sendLoadData(state.liveShells, state.blankShells);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-test]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const action = btn.dataset.test!;
      
      if (action === 'cuff-op') {
        handleCuff();
        return;
      }

      const [kind, target] = action.split('-');
      let dmg = 0;
      if (kind === 'live') dmg = 1;
      if (kind === 'heal') dmg = -1;
      
      handleShot({ damage: dmg, self: target === 'self' });
    });
  });
}

// ==========================================
// BOOT SEQUENCE (Auto-Polling & Debug Mode)
// ==========================================

currentView = 'blank';
render();

// 1. Start the game sequence immediately (Debug Mode)
showShellsSequence();

// 2. Setup background connection loop
const savedUrl = localStorage.getItem('wsUrl') || 'ws://192.168.4.1:81';
esp32 = new ESP32Connection(savedUrl, handleShot, setStatus, handleEmptyGun);
esp32.connect(); 
// Note: connect() will fail if the ESP32 isn't on, but the ESP32Connection
// class will automatically retry every 3 seconds (scheduleReconnect).