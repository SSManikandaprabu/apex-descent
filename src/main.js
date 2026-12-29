import { Game } from './game.js';

const canvas = document.getElementById('game-canvas');
const hud = document.getElementById('hud');
const menuScreen = document.getElementById('menu-screen');
const pauseScreen = document.getElementById('pause-screen');
const resultScreen = document.getElementById('result-screen');
const countdownEl = document.getElementById('countdown-overlay');
const popupContainer = document.getElementById('popup-container');
function showAssetError() {}

// HUD refs
const hudTimer = document.getElementById('hud-timer');
const hudGap = document.getElementById('hud-gap');
const hudProgress = document.getElementById('hud-progress-bar');
const hudRoadName = document.getElementById('hud-road-name');
const hudSpeed = document.getElementById('hud-speed');
const hudSpeedBar = document.getElementById('hud-speed-bar');
const hudStateBadge = document.getElementById('hud-state-badge');
const hudScore = document.getElementById('hud-score');
const hudMultiplier = document.getElementById('hud-multiplier');
const hudComboBar = document.getElementById('hud-combo-bar');
const hudTricksCount = document.getElementById('hud-tricks-count');

// Result refs
const resultBadge = document.getElementById('result-badge');
const resultTitle = document.getElementById('result-title');
const resultSubtitle = document.getElementById('result-subtitle');
const resTime = document.getElementById('res-time');
const resScore = document.getElementById('res-score');
const resTricks = document.getElementById('res-tricks');
const resGap = document.getElementById('res-gap');

// Minimap
const minimapCanvas = document.getElementById('minimap-canvas');
const mmCtx = minimapCanvas.getContext('2d');

let selectedTrack = 0;

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const d = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
}

function drawMinimap(track, playerS, rivalS) {
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  mmCtx.clearRect(0, 0, w, h);

  const b = track.bounds;
  const pad = 16;
  const spanX = Math.max(10, b.maxX - b.minX);
  const spanZ = Math.max(10, b.maxZ - b.minZ);
  const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
  const ox = w * 0.5 - ((b.minX + b.maxX) * 0.5) * scale;
  const oz = h * 0.5 - ((b.minZ + b.maxZ) * 0.5) * scale;

  const toXY = (pos) => [pos.x * scale + ox, pos.z * scale + oz];

  // Track polyline
  mmCtx.beginPath();
  mmCtx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
  mmCtx.lineWidth = 4;
  mmCtx.lineCap = 'round';
  mmCtx.lineJoin = 'round';
  for (let i = 0; i < track.samples.length; i += 4) {
    const [x, y] = toXY(track.samples[i].pos);
    if (i === 0) mmCtx.moveTo(x, y);
    else mmCtx.lineTo(x, y);
  }
  mmCtx.stroke();

  // Finish marker
  const [fx, fy] = toXY(track.sampleAt(track.length - 16).pos);
  mmCtx.fillStyle = '#ef4444';
  mmCtx.fillRect(fx - 4, fy - 4, 8, 8);

  // Kai dot
  const [rx, ry] = toXY(track.sampleAt(rivalS).pos);
  mmCtx.beginPath();
  mmCtx.fillStyle = '#38bdf8';
  mmCtx.arc(rx, ry, 4.5, 0, Math.PI * 2);
  mmCtx.fill();

  // Player dot
  const [px, py] = toXY(track.sampleAt(playerS).pos);
  mmCtx.beginPath();
  mmCtx.fillStyle = '#ff6b2b';
  mmCtx.arc(px, py, 5.2, 0, Math.PI * 2);
  mmCtx.fill();
  mmCtx.strokeStyle = '#ffffff';
  mmCtx.lineWidth = 1.5;
  mmCtx.stroke();
}

function showPopup(text, style = 'trick') {
  const el = document.createElement('div');
  el.className = `popup-msg ${style}`;
  el.textContent = text;
  popupContainer.appendChild(el);
  setTimeout(() => el.remove(), 1400);
}

const game = new Game(canvas, {
  onStateChange(mode, roadName) {
    hudRoadName.textContent = roadName;
    menuScreen.classList.toggle('hidden', mode !== 'menu');
    pauseScreen.classList.toggle('hidden', mode !== 'paused');
    resultScreen.classList.toggle('hidden', mode !== 'finished');
    hud.classList.toggle('hidden', mode === 'menu');
    if (mode === 'racing') {
      countdownEl.classList.add('hidden');
    }
  },
  onCountdown(label) {
    countdownEl.classList.remove('hidden');
    countdownEl.textContent = label;
    countdownEl.style.animation = 'none';
    // Trigger reflow to restart pop animation
    void countdownEl.offsetWidth;
    countdownEl.style.animation = 'countPop 0.65s ease-out';
    if (label === 'GO!') {
      setTimeout(() => countdownEl.classList.add('hidden'), 650);
    }
  },
  onPopup: showPopup,
  onAssetError: showAssetError,
  onHUD(data) {
    hudTimer.textContent = formatTime(data.time);
    const gap = data.gapMeters;
    hudGap.textContent = gap === 0 ? '0m' : (gap > 0 ? `+${gap}m` : `${gap}m`);
    hudGap.className = 'hud-value ' + (gap > 0 ? 'gap-ahead' : (gap < 0 ? 'gap-behind' : 'gap-even'));
    hudProgress.style.width = `${(data.progress * 100).toFixed(1)}%`;

    hudSpeed.textContent = data.speedKmh;
    const pct = Math.min(100, Math.max(0, ((data.speedKmh - 40) / 65) * 100));
    hudSpeedBar.style.width = `${pct.toFixed(1)}%`;
    hudStateBadge.textContent = data.stateLabel;

    hudScore.textContent = data.score.toLocaleString();
    hudMultiplier.textContent = `x${data.multiplier}`;
    hudComboBar.style.width = `${(data.comboFrac * 100).toFixed(1)}%`;
    hudTricksCount.textContent = data.tricks;

    if (minimapCanvas.offsetParent !== null) {
      drawMinimap(data.track, data.playerS, data.rivalS);
    }
  },
  onFinish(res) {
    const won = res.place === 1;
    resultBadge.textContent = won ? '1ST PLACE' : '2ND PLACE';
    resultBadge.className = won ? 'result-badge' : 'result-badge second';
    resultTitle.textContent = won ? 'VICTORY!' : 'FINISH!';
    resultSubtitle.textContent = won
      ? 'Crossed the Torii Gate ahead of Kai'
      : 'Kai reached the Torii Gate first — run it back!';
    resTime.textContent = formatTime(res.time);
    resScore.textContent = res.score.toLocaleString();
    resTricks.textContent = res.tricks;
    resGap.textContent = res.gapMeters >= 0 ? `+${res.gapMeters}m` : `${res.gapMeters}m`;
  },
});

// ---- Menu & UI Event Listeners ----
const roadCards = document.querySelectorAll('.road-card');
roadCards.forEach((card) => {
  card.addEventListener('click', () => {
    roadCards.forEach((c) => c.classList.remove('selected'));
    card.classList.add('selected');
    selectedTrack = Number(card.dataset.track);
    game.loadTrack(selectedTrack);
  });
});

function setQualityUI(q) {
  document.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.quality === q);
  });
  game.applyQuality(q);
}

document.querySelectorAll('.seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => setQualityUI(btn.dataset.quality));
});

document.getElementById('btn-start').addEventListener('click', () => game.startRace(selectedTrack));
document.getElementById('btn-pause').addEventListener('click', () => game.togglePause());
document.getElementById('btn-resume').addEventListener('click', () => game.togglePause());
document.getElementById('btn-restart-pause').addEventListener('click', () => game.startRace(selectedTrack));
document.getElementById('btn-menu-pause').addEventListener('click', () => game.goToMenu());
document.getElementById('btn-ride-again').addEventListener('click', () => game.startRace(selectedTrack));
document.getElementById('btn-choose-road').addEventListener('click', () => game.goToMenu());

const muteBtn = document.getElementById('btn-mute');
muteBtn.addEventListener('click', () => {
  game.sound.unlock();
  const muted = game.sound.toggleMute();
  muteBtn.textContent = muted ? '🔇' : '🔊';
});

// ---- Keyboard Controls ----
const onKey = (e, down) => {
  const code = e.code;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'].includes(code)) {
    e.preventDefault();
  }
  if (code === 'ArrowLeft' || code === 'KeyA') game.input.left = down;
  if (code === 'ArrowRight' || code === 'KeyD') game.input.right = down;
  if (code === 'ArrowUp' || code === 'KeyW') game.input.up = down;
  if (code === 'Space') game.input.slide = down;
  if (code === 'KeyJ' && down && !e.repeat) game.queueJump();
  if ((code === 'Escape' || code === 'KeyP') && down && !e.repeat) game.togglePause();
  if (code === 'KeyR' && down && !e.repeat && (game.mode === 'racing' || game.mode === 'finished')) {
    game.startRace(selectedTrack);
  }
};
window.addEventListener('keydown', (e) => onKey(e, true));
window.addEventListener('keyup', (e) => onKey(e, false));

// ---- Mobile Touch Buttons ----
function bindTouchHold(id, prop) {
  const el = document.getElementById(id);
  const start = (e) => {
    e.preventDefault();
    game.sound.unlock();
    game.input[prop] = true;
    el.classList.add('active');
  };
  const end = (e) => {
    e.preventDefault();
    game.input[prop] = false;
    el.classList.remove('active');
  };
  el.addEventListener('pointerdown', start);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('pointerleave', end);
}

bindTouchHold('touch-left', 'left');
bindTouchHold('touch-right', 'right');
bindTouchHold('touch-up', 'up');
bindTouchHold('touch-slide', 'slide');

const jumpBtn = document.getElementById('touch-jump');
jumpBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  game.sound.unlock();
  game.queueJump();
  jumpBtn.classList.add('active');
});
jumpBtn.addEventListener('pointerup', () => jumpBtn.classList.remove('active'));
jumpBtn.addEventListener('pointercancel', () => jumpBtn.classList.remove('active'));
