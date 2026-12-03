// Mouse and keyboard for Emberfall Hollow: picking buildings from the menu,
// placing them on the map, selecting settlers and buildings, and the time controls.
// All coordinates are converted from screen pixels to the 1280x720 logical view.

import { BUILDINGS, BUILD_ORDER, MAP, PANEL, TOPBAR, VIEW } from './config.js';
import { buildingAt, canPlace, pixelToTile } from './world.js';
import { canAfford, makeBuilding, payCost } from './state.js';
import { ensureAudio, playSound } from './audio.js';

/** Wire the canvas and keyboard up to `state`; `redraw` is called after every action. */
export function attachInput(canvas, state, redraw) {
  const toLogical = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  };

  canvas.addEventListener('mousemove', (event) => {
    const p = toLogical(event);
    const tile = pixelToTile(p.x, p.y);
    state.hoverTile = tile;
    if (state.ghost && tile) {
      const def = BUILDINGS[state.ghost.type];
      state.ghost.col = tile.col;
      state.ghost.row = tile.row;
      state.ghost.valid = canPlace(state.terrain, state.buildings, tile.col, tile.row, def.w, def.h);
    }
    redraw();
  });

  canvas.addEventListener('click', (event) => {
    ensureAudio();
    const p = toLogical(event);
    if (state.showHelp) { state.showHelp = false; redraw(); return; }
    if (state.screen === 'title') {
      if (p.x >= 540 && p.x <= 740 && p.y >= 500 && p.y <= 548) {
        state.screen = 'play';
        playSound('click');
      }
      redraw();
      return;
    }
    if (state.gameOver) {
      if (p.x >= 540 && p.x <= 740 && p.y >= 385 && p.y <= 429) {
        window.dispatchEvent(new CustomEvent('emberfall-restart'));
      }
      redraw();
      return;
    }
    if (handleTopBarClick(state, p)) { redraw(); return; }
    if (handlePanelClick(state, p)) { redraw(); return; }
    handleMapClick(state, p);
    redraw();
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === 'escape') {
      state.ghost = null;
      state.selectedBuilding = null;
      state.selectedColonist = null;
      state.showHelp = false;
      redraw();
      return;
    }
    if (key === ' ') {
      event.preventDefault();
      if (state.screen === 'play') state.paused = !state.paused;
      redraw();
      return;
    }
    if (key === '?' || key === 'h') { state.showHelp = !state.showHelp; redraw(); return; }
    if (key === '+' || key === '=') { state.speed = state.speed >= 3 ? 1 : state.speed + 1; redraw(); return; }
    if (key === '-') { state.speed = state.speed <= 1 ? 3 : state.speed - 1; redraw(); return; }
    if (key === 'r' && state.gameOver) { window.dispatchEvent(new CustomEvent('emberfall-restart')); return; }
    if (state.screen !== 'play' || state.gameOver) return;
    const type = BUILD_ORDER.find((t) => BUILDINGS[t].key === key);
    if (type) {
      selectBuildType(state, type);
      redraw();
    }
  });
}

/** The pause / speed / mute / help buttons in the top bar. Returns true when handled. */
function handleTopBarClick(state, p) {
  if (p.y < 8 || p.y > 40) return false;
  const labels = ['pause', 'speed1', 'speed2', 'speed3', 'mute', 'help'];
  let bx = VIEW.width - 16;
  for (let i = labels.length - 1; i >= 0; i -= 1) {
    bx -= 40 + 6;
    if (p.x >= bx && p.x <= bx + 40) {
      const action = labels[i];
      if (action === 'pause') state.paused = !state.paused;
      else if (action.startsWith('speed')) { state.speed = Number(action.slice(5)); state.paused = false; }
      else if (action === 'mute') { state.muted = !state.muted; }
      else if (action === 'help') state.showHelp = !state.showHelp;
      playSound('click');
      return true;
    }
  }
  return false;
}

/** The build menu rows in the side panel. Returns true when a row was clicked. */
function handlePanelClick(state, p) {
  const { x, y, width } = PANEL;
  if (p.x < x || p.x > x + width) return false;
  let ry = y + 34;
  for (const type of BUILD_ORDER) {
    if (p.y >= ry && p.y < ry + 34) {
      selectBuildType(state, type);
      return true;
    }
    ry += 34;
  }
  // The roster: click a settler's row to select them.
  const rosterY = y + 34 + BUILD_ORDER.length * 34 + 8 + 16;
  let sy = rosterY;
  for (const c of state.colonists) {
    if (p.y >= sy - 4 && p.y < sy + 16) {
      state.selectedColonist = c.id;
      state.selectedBuilding = null;
      playSound('click');
      return true;
    }
    sy += 20;
  }
  return false;
}

/** Pick a building type to place: arm the ghost, or disarm it when picked twice. */
export function selectBuildType(state, type) {
  ensureAudio();
  if (state.ghost && state.ghost.type === type) { state.ghost = null; return; }
  const def = BUILDINGS[type];
  const tile = state.hoverTile || { col: 10, row: 7 };
  state.ghost = {
    type,
    name: def.name,
    w: def.w,
    h: def.h,
    col: tile.col,
    row: tile.row,
    valid: canPlace(state.terrain, state.buildings, tile.col, tile.row, def.w, def.h),
  };
  playSound('click');
}

/** Clicks on the map: place the armed ghost, or select what is under the cursor. */
function handleMapClick(state, p) {
  const tile = pixelToTile(p.x, p.y);
  if (!tile) return;
  if (state.ghost) {
    const def = BUILDINGS[state.ghost.type];
    if (!canPlace(state.terrain, state.buildings, tile.col, tile.row, def.w, def.h)) {
      playSound('leave');
      return;
    }
    if (!canAfford(state, def.cost)) {
      state.ghost = null;
      playSound('leave');
      return;
    }
    payCost(state, def.cost);
    const b = makeBuilding(state.ghost.type, tile.col, tile.row);
    state.buildings.push(b);
    state.ghost = null;
    state.selectedBuilding = b.id;
    state.selectedColonist = null;
    playSound('build');
    return;
  }
  const b = buildingAt(state.buildings, tile.col, tile.row);
  if (b) {
    state.selectedBuilding = b.id;
    state.selectedColonist = null;
    playSound('click');
    return;
  }
  // Otherwise select the nearest settler within a tile and a half.
  let best = null;
  let bestDist = 42;
  for (const c of state.colonists) {
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < bestDist) { bestDist = d; best = c; }
  }
  state.selectedColonist = best ? best.id : null;
  state.selectedBuilding = null;
  if (best) playSound('click');
}
