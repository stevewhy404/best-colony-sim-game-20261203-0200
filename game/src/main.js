// Emberfall Hollow: boot, the fixed-step game loop, and the screenshot hook.
// The loop runs the simulation at the fixed STEP whatever the display's rate,
// draws every frame, and saves the best score in this browser only.

import { BEST_KEY, MAP_SEED, STEP, VIEW } from './config.js';
import { newGame } from './state.js';
import { stepGame } from './economy.js';
import { drawFrame } from './render.js';
import { attachInput } from './input.js';
import { ensureAudio, playSound, setMuted } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

/** Fit the fixed 1280x720 logical view into the window, keeping its shape. */
function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}

function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY) || 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest(best) {
  try {
    window.localStorage.setItem(BEST_KEY, String(best));
  } catch {
    // A browser that refuses storage still plays.
  }
}

/** One audible moment: route a game sound through the synth, unless muted. */
function onSound(name) {
  if (name === 'mute') return;
  playSound(name);
}

let state;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  // Screenshot mode: a fixed scene, paused, sound off, no title screen.
  state = stageShot(shot, MAP_SEED);
  state.muted = true;
  setMuted(true);
} else {
  state = newGame(MAP_SEED);
}
state.best = Math.max(loadBest(), state.best || 0);

function redraw() {
  drawFrame(ctx, state);
  statusLine.textContent = `Day ${state.day}, ${state.colonists.length} settlers, score ${state.score}`;
  if (state.best > loadBest()) saveBest(state.best);
}

function restart() {
  const best = state.best;
  state = newGame(MAP_SEED);
  state.best = best;
  state.screen = 'play';
  redraw();
}

window.addEventListener('emberfall-restart', restart);
window.addEventListener('resize', () => { fitCanvas(); redraw(); });
document.addEventListener('pointerdown', ensureAudio, { once: true });

attachInput(canvas, state, redraw);

let last = performance.now();
let accumulator = 0;

/** The loop: real time in, fixed STEPs of simulation out, one frame drawn. */
function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  setMuted(state.muted);
  if (!state.paused && state.screen === 'play' && !state.gameOver) {
    accumulator += elapsed * state.speed;
    let guard = 0;
    while (accumulator >= STEP && guard < 600) {
      stepGame(state, STEP, onSound);
      accumulator -= STEP;
      guard += 1;
    }
    if (guard >= 600) accumulator = 0;
  }
  redraw();
  requestAnimationFrame(frame);
}

fitCanvas();
redraw();
requestAnimationFrame(frame);
