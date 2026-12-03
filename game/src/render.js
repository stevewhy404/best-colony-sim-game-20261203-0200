// Every pixel Emberfall Hollow draws: the valley, its buildings and settlers, the
// resource bar, the build menu, the roster, the log and the overlays. All UI is drawn
// on the one canvas, so a screenshot shows exactly what the player sees.

import {
  BUILDINGS, BUILD_ORDER, LOGBAR, MAP, PALETTE, PANEL, RESOURCES, RESOURCE_GLYPH,
  RESOURCE_LABEL, SEASONS, TOPBAR, VIEW,
} from './config.js';
import { TERRAIN } from './config.js';
import { buildingAt, tileCentre } from './world.js';
import { housing, seasonOf, storageCap } from './state.js';

/** Rounded-rectangle path (ctx.roundRect is not in every headless build). */
function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function text(ctx, str, x, y, size, colour, align = 'left', bold = false) {
  ctx.fillStyle = colour;
  ctx.font = `${bold ? '700 ' : ''}${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

/** A tiny resource glyph: log, rock, wheat, leaf, plank or pot, in its colour. */
export function drawGlyph(ctx, resource, x, y, s) {
  const g = RESOURCE_GLYPH[resource];
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = g.colour;
  ctx.strokeStyle = g.colour;
  ctx.lineWidth = Math.max(1, s * 0.12);
  if (g.shape === 'log') {
    ctx.fillRect(-s / 2, -s * 0.22, s, s * 0.44);
    ctx.beginPath(); ctx.arc(s / 2, 0, s * 0.22, 0, Math.PI * 2); ctx.fillStyle = '#d9b078'; ctx.fill();
  } else if (g.shape === 'rock') {
    ctx.beginPath();
    ctx.moveTo(-s / 2, s * 0.3); ctx.lineTo(-s * 0.2, -s * 0.4); ctx.lineTo(s * 0.35, -s * 0.25);
    ctx.lineTo(s / 2, s * 0.3); ctx.closePath(); ctx.fill();
  } else if (g.shape === 'wheat') {
    ctx.beginPath(); ctx.moveTo(0, s / 2); ctx.lineTo(0, -s / 2); ctx.stroke();
    for (let i = 0; i < 3; i += 1) {
      const yy = -s * 0.35 + i * s * 0.22;
      ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(-s * 0.3, yy - s * 0.16); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(s * 0.3, yy - s * 0.16); ctx.stroke();
    }
  } else if (g.shape === 'leaf') {
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.32, s * 0.48, 0.6, 0, Math.PI * 2); ctx.fill();
  } else if (g.shape === 'plank') {
    ctx.fillRect(-s / 2, -s * 0.3, s, s * 0.22);
    ctx.fillRect(-s / 2, 0, s, s * 0.22);
    ctx.fillRect(-s / 2, s * 0.3, s, s * 0.22);
  } else if (g.shape === 'pot') {
    ctx.beginPath(); ctx.arc(0, s * 0.1, s * 0.42, 0, Math.PI); ctx.fill();
    ctx.fillRect(-s * 0.42, -s * 0.1, s * 0.84, s * 0.2);
  }
  ctx.restore();
}

/** The whole frame: top bar, map, side panel, log bar, overlays. */
export function drawFrame(ctx, state) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawTopBar(ctx, state);
  drawMap(ctx, state);
  drawPanel(ctx, state);
  drawLogBar(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.showHelp) drawHelp(ctx, state);
  if (state.gameOver) drawGameOver(ctx, state);
  // Night falls over the valley; winter dusts it white.
  const season = seasonOf(state);
  if (state.screen === 'play' && state.dayProgress > 0.78) {
    ctx.fillStyle = PALETTE.night;
    ctx.fillRect(MAP.x, MAP.y, MAP.cols * MAP.tile, MAP.rows * MAP.tile);
  }
  if (state.screen === 'play' && season.name === 'Winter') {
    ctx.fillStyle = PALETTE.snow;
    ctx.fillRect(MAP.x, MAP.y, MAP.cols * MAP.tile, MAP.rows * MAP.tile);
  }
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = PALETTE.topbar;
  ctx.fillRect(0, 0, VIEW.width, TOPBAR.height);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, TOPBAR.height - 2, VIEW.width, 2);
  text(ctx, 'EMBERFALL HOLLOW', 16, 15, 17, PALETTE.accent, 'left', true);
  text(ctx, 'a colony sim', 16, 34, 11, PALETTE.muted);
  const season = seasonOf(state);
  const dayText = `Day ${state.day} · ${season.name} ${season.dayInSeason}/${8} · Year ${state.year}`;
  text(ctx, dayText, 250, 15, 15, PALETTE.text, 'left', true);
  // Day-progress sun arc.
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(258, 36, 7, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.arc(258 - 7 + 14 * state.dayProgress, 36 - Math.sin(state.dayProgress * Math.PI) * 7, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Resources with counts.
  let x = 478;
  for (const res of RESOURCES) {
    drawGlyph(ctx, res, x, 24, 15);
    const amount = state.resources[res];
    const cap = storageCap(state, res);
    const colour = amount >= cap ? PALETTE.warn : PALETTE.text;
    text(ctx, `${amount}`, x + 11, 24, 14, colour, 'left', true);
    text(ctx, `/${cap}`, x + 11 + ctx.measureText(`${amount}`).width + 2, 26, 10, PALETTE.dim);
    x += 82;
  }
  const homes = housing(state);
  text(ctx, `Settlers ${state.colonists.length}  ·  Beds ${homes.beds}`, 478, 42, 11, PALETTE.muted);
  text(ctx, `Score ${state.score}   Best ${state.best}`, 700, 42, 11, PALETTE.muted);
  // Time controls, right-aligned.
  const buttons = [
    { label: state.paused ? '▶' : '❚❚', action: 'pause' },
    { label: '1×', action: 'speed1' },
    { label: '2×', action: 'speed2' },
    { label: '3×', action: 'speed3' },
    { label: state.muted ? '♪✕' : '♪', action: 'mute' },
    { label: '?', action: 'help' },
  ];
  let bx = VIEW.width - 16;
  for (let i = buttons.length - 1; i >= 0; i -= 1) {
    const b = buttons[i];
    const w = 40;
    bx -= w + 6;
    const active = (b.action === 'pause' && state.paused)
      || (b.action === `speed${state.speed}` && !state.paused);
    ctx.fillStyle = active ? PALETTE.accent : PALETTE.panel;
    rr(ctx, bx, 8, w, 32, 6); ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1; ctx.stroke();
    text(ctx, b.label, bx + w / 2, 25, 13, active ? '#241d17' : PALETTE.text, 'center', true);
  }
}

function drawMap(ctx, state) {
  const { x, y, tile, cols, rows } = MAP;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const t = state.terrain[r][c];
      const px = x + c * tile;
      const py = y + r * tile;
      ctx.fillStyle = t === TERRAIN.FOREST ? PALETTE.forest
        : t === TERRAIN.ROCK ? PALETTE.rock
        : t === TERRAIN.WATER ? PALETTE.water
        : t === TERRAIN.MEADOW ? PALETTE.meadow
        : t === TERRAIN.CLEARING ? PALETTE.clearing
        : ((c + r) % 2 === 0 ? PALETTE.grass : PALETTE.grassDark);
      ctx.fillRect(px, py, tile, tile);
      // A deterministic sprinkle: grass tufts, pine crowns, pebbles, ripples.
      const h = ((c * 73 + r * 149 + state.seed) % 97) / 97;
      if (t === TERRAIN.GRASS || t === TERRAIN.MEADOW) {
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px + 8 + h * 20, py + 26); ctx.lineTo(px + 11 + h * 20, py + 19);
        ctx.moveTo(px + 14 + h * 20, py + 26); ctx.lineTo(px + 14 + h * 20, py + 20);
        ctx.stroke();
      } else if (t === TERRAIN.FOREST) {
        ctx.fillStyle = '#2c4a1e';
        ctx.beginPath(); ctx.arc(px + 20, py + 18, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4a7a30';
        ctx.beginPath(); ctx.arc(px + 16, py + 15, 7, 0, Math.PI * 2); ctx.fill();
      } else if (t === TERRAIN.ROCK) {
        ctx.fillStyle = '#8f8f98';
        ctx.beginPath();
        ctx.moveTo(px + 10, py + 30); ctx.lineTo(px + 16, py + 14);
        ctx.lineTo(px + 28, py + 16); ctx.lineTo(px + 32, py + 30); ctx.closePath(); ctx.fill();
      } else if (t === TERRAIN.WATER) {
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath(); ctx.moveTo(px + 8, py + 20 + h * 8); ctx.lineTo(px + 30, py + 20 + h * 8); ctx.stroke();
      }
    }
  }
  // Dirt paths from the hearth to the map's heart.
  ctx.fillStyle = PALETTE.path;
  const hearth = tileCentre(state.hearth.col + 1, state.hearth.row);
  ctx.fillRect(hearth.x - 4, y, 8, rows * tile);
  ctx.fillRect(x, hearth.y - 4, cols * tile, 8);
  drawHearth(ctx, hearth.x, hearth.y, state);
  for (const b of state.buildings) drawBuilding(ctx, state, b);
  placedLabels = [];
  for (const c of state.colonists) drawColonist(ctx, state, c);
  if (state.ghost) drawGhost(ctx, state);
  // Map frame.
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 1, y - 1, cols * tile + 2, rows * tile + 2);
}

function drawHearth(ctx, x, y, state) {
  ctx.fillStyle = '#6b5a44';
  ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2c1e';
  ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill();
  const flick = 3 + Math.sin(state.dayProgress * 40) * 1.5;
  ctx.fillStyle = '#e8862e';
  ctx.beginPath(); ctx.arc(x, y - 2, flick + 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c94c';
  ctx.beginPath(); ctx.arc(x, y - 2, flick, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'OLD HEARTH', x, y + 26, 9, PALETTE.text, 'center', true);
}

function drawBuilding(ctx, state, b) {
  const def = BUILDINGS[b.type];
  const px = MAP.x + b.col * MAP.tile;
  const py = MAP.y + b.row * MAP.tile;
  const w = b.w * MAP.tile;
  const h = b.h * MAP.tile;
  if (!b.built) {
    // Scaffold: pale frame and a progress bar.
    ctx.fillStyle = 'rgba(217, 176, 120, 0.35)';
    ctx.fillRect(px + 3, py + 3, w - 6, h - 6);
    ctx.strokeStyle = '#d9b078';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 3, py + 3, w - 6, h - 6);
    ctx.beginPath();
    ctx.moveTo(px + 3, py + 3); ctx.lineTo(px + w - 3, py + h - 3);
    ctx.moveTo(px + w - 3, py + 3); ctx.lineTo(px + 3, py + h - 3);
    ctx.stroke();
    ctx.fillStyle = '#241d17';
    ctx.fillRect(px + 6, py + h - 12, w - 12, 6);
    ctx.fillStyle = PALETTE.accent;
    ctx.fillRect(px + 6, py + h - 12, (w - 12) * b.progress, 6);
    text(ctx, `${Math.round(b.progress * 100)}%`, px + w / 2, py + h / 2, 12, PALETTE.text, 'center', true);
    return;
  }
  ctx.fillStyle = def.colour;
  rr(ctx, px + 4, py + 4, w - 8, h - 8, 5); ctx.fill();
  ctx.fillStyle = def.roof;
  if (b.type === 'farm') {
    // Crop rows: green in spring, gold at harvest, pale under snow.
    const season = seasonOf(state);
    ctx.fillStyle = season.name === 'Winter' ? '#dfe8dd'
      : season.name === 'Autumn' ? '#c9a227' : '#5e8c4a';
    for (let i = 0; i < 3; i += 1) {
      ctx.fillRect(px + 10, py + 12 + i * 20, w - 20, 10);
    }
    ctx.fillStyle = '#8a6a3a';
    for (let i = 0; i < 4; i += 1) ctx.fillRect(px + 12 + i * ((w - 24) / 3), py + 8, 3, h - 16);
  } else if (b.type === 'well') {
    ctx.fillStyle = '#3d6f8a';
    ctx.beginPath(); ctx.arc(px + 20, py + 20, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5d7d8f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px + 20, py + 20, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = def.roof;
    ctx.fillRect(px + 4, py + 2, 32, 5);
  } else if (b.type === 'tower') {
    ctx.fillRect(px + w / 2 - 10, py + 8, 20, h - 16);
    ctx.fillStyle = '#e8862e';
    ctx.beginPath(); ctx.arc(px + w / 2, py + 10, 6, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(px + 4, py + h * 0.45);
    ctx.lineTo(px + w / 2, py + 6);
    ctx.lineTo(px + w - 4, py + h * 0.45);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a2c1e';
    ctx.fillRect(px + w / 2 - 6, py + h - 18, 12, 14);
    if (b.type === 'kitchen') {
      ctx.fillStyle = '#5d5d66';
      ctx.fillRect(px + w - 16, py + 2, 7, 16);
      ctx.fillStyle = 'rgba(240,240,240,0.5)';
      ctx.beginPath(); ctx.arc(px + w - 12, py - 2, 4, 0, Math.PI * 2); ctx.fill();
    }
    if (b.type === 'lumber') {
      ctx.fillStyle = '#5d4123';
      ctx.fillRect(px + 8, py + h - 14, w - 16, 6);
      ctx.fillRect(px + 10, py + h - 21, w - 20, 6);
    }
    if (b.type === 'quarry') {
      ctx.fillStyle = '#b9b9c0';
      ctx.fillRect(px + 10, py + h - 16, 16, 10);
      ctx.fillRect(px + w - 26, py + h - 14, 14, 8);
    }
  }
  if (b.damage > 0) {
    text(ctx, '⚠ damaged', px + w / 2, py + h - 6, 10, PALETTE.warn, 'center', true);
  }
  if (state.selectedBuilding === b.id) {
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(px + 1, py + 1, w - 2, h - 2);
  }
  // Name tag on the roofline.
  text(ctx, b.name, px + w / 2, py - 6, 10, PALETTE.text, 'center', true);
}

/** Name-label slots placed this frame, so two settlers sharing a tile stagger. */
let placedLabels = [];

function drawColonist(ctx, state, c) {
  const bob = (c.state === 'toWork' || c.state === 'hauling' || c.state === 'leaving' || c.state === 'arriving')
    ? Math.abs(Math.sin(c.walkPhase)) * 3 : Math.sin(c.walkPhase * 0.4) * 0.8;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(c.x, c.y + 9, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak and head.
  ctx.fillStyle = c.colour;
  ctx.beginPath(); ctx.arc(c.x, c.y - bob - 2, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath(); ctx.arc(c.x, c.y - bob - 9, 5, 0, Math.PI * 2); ctx.fill();
  // Working swing: a tool arc while the cycle runs.
  if (c.state === 'working') {
    const swing = Math.sin(c.workTimer * 6) * 0.6;
    ctx.strokeStyle = '#d9d9d9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(c.x + 6, c.y - bob - 4);
    ctx.lineTo(c.x + 12 + swing * 4, c.y - bob - 12);
    ctx.stroke();
  }
  // Carried yield rides over the shoulder.
  if (c.carrying) drawGlyph(ctx, c.carrying, c.x, c.y - bob - 20, 11);
  // Name + job, always readable: this is a colony sim about people. Settlers
  // sharing a tile stagger their labels upward instead of printing over each other.
  const label = `${c.name} · ${c.job}`;
  ctx.font = '700 10px system-ui, sans-serif';
  const lw = ctx.measureText(label).width;
  let labelY = c.y - bob - 25;
  for (let n = 0; n < 3; n += 1) {
    const clash = placedLabels.some((s) => Math.abs(s.x - c.x) < 48 && Math.abs(s.y - labelY) < 13);
    if (!clash) break;
    labelY -= 15;
  }
  placedLabels.push({ x: c.x, y: labelY });
  ctx.fillStyle = 'rgba(20, 14, 10, 0.72)';
  rr(ctx, c.x - lw / 2 - 3, labelY - 7, lw + 6, 13, 4); ctx.fill();
  text(ctx, label, c.x, labelY, 10, '#f2e8d5', 'center', true);
  if (state.selectedColonist === c.id) {
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(c.x, c.y - bob - 2, 14, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawGhost(ctx, state) {
  const g = state.ghost;
  const px = MAP.x + g.col * MAP.tile;
  const py = MAP.y + g.row * MAP.tile;
  const w = g.w * MAP.tile;
  const h = g.h * MAP.tile;
  ctx.fillStyle = g.valid ? 'rgba(123, 192, 67, 0.4)' : 'rgba(224, 90, 78, 0.45)';
  ctx.fillRect(px, py, w, h);
  ctx.strokeStyle = g.valid ? PALETTE.good : PALETTE.bad;
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, w, h);
  text(ctx, g.valid ? g.name : 'No room here', px + w / 2, py - 8, 11, g.valid ? PALETTE.good : PALETTE.bad, 'center', true);
}

function drawPanel(ctx, state) {
  const { x, y, width, height } = PANEL;
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x, y, width, height, 8); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1; ctx.stroke();
  text(ctx, 'BUILD  —  click a building, then click the map', x + 14, y + 18, 12, PALETTE.accent, 'left', true);
  // Build menu rows.
  let ry = y + 34;
  const rowH = 34;
  for (const type of BUILD_ORDER) {
    const def = BUILDINGS[type];
    const affordable = canAffordLocal(state, def.cost);
    const selected = state.ghost && state.ghost.type === type;
    if (selected) {
      ctx.fillStyle = '#3a2f22';
      rr(ctx, x + 8, ry, width - 16, rowH - 4, 6); ctx.fill();
      ctx.strokeStyle = PALETTE.accent; ctx.lineWidth = 1.5; ctx.stroke();
    }
    ctx.fillStyle = def.colour;
    rr(ctx, x + 14, ry + 6, 18, 18, 3); ctx.fill();
    text(ctx, def.key === '0' ? '0' : def.key, x + 23, ry + 16, 11, '#fff', 'center', true);
    text(ctx, def.name, x + 40, ry + 12, 13, affordable ? PALETTE.text : PALETTE.dim, 'left', true);
    text(ctx, def.blurb, x + 40, ry + 25, 10, PALETTE.muted);
    let cx = x + width - 16;
    for (const [res, amount] of Object.entries(def.cost).reverse()) {
      text(ctx, `${amount}`, cx - 14, ry + 16, 12, affordable ? PALETTE.text : PALETTE.bad, 'right', true);
      drawGlyph(ctx, res, cx - 26, ry + 15, 13);
      cx -= 52;
    }
    ry += rowH;
  }
  // Roster of settlers.
  const rosterY = ry + 8;
  text(ctx, `SETTLERS (${state.colonists.length})`, x + 14, rosterY, 12, PALETTE.accent, 'left', true);
  let sy = rosterY + 16;
  const shown = state.colonists.slice(0, 6);
  for (const c of shown) {
    if (sy > y + height - 30) break;
    ctx.fillStyle = c.colour;
    ctx.beginPath(); ctx.arc(x + 22, sy + 6, 6, 0, Math.PI * 2); ctx.fill();
    const sel = state.selectedColonist === c.id;
    text(ctx, c.name, x + 34, sy + 6, 12, sel ? PALETTE.accent : PALETTE.text, 'left', sel);
    text(ctx, c.job, x + 110, sy + 6, 11, PALETTE.muted);
    // Hunger bar.
    ctx.fillStyle = '#3a2f22';
    ctx.fillRect(x + 180, sy + 1, 90, 9);
    ctx.fillStyle = c.hunger > 50 ? PALETTE.good : c.hunger > 25 ? PALETTE.warn : PALETTE.bad;
    ctx.fillRect(x + 180, sy + 1, 90 * (c.hunger / 100), 9);
    text(ctx, 'hunger', x + 274, sy + 6, 9, PALETTE.dim);
    // Energy dot.
    ctx.fillStyle = c.energy > 30 ? '#7fb3d9' : PALETTE.bad;
    ctx.beginPath(); ctx.arc(x + width - 30, sy + 6, 4, 0, Math.PI * 2); ctx.fill();
    sy += 20;
  }
  if (state.colonists.length > shown.length) {
    text(ctx, `…and ${state.colonists.length - shown.length} more settlers`, x + 14, sy, 11, PALETTE.muted);
  }
  // Selected detail, at the panel's foot.
  const footY = y + height - 26;
  if (state.selectedColonist) {
    const c = state.colonists.find((v) => v.id === state.selectedColonist);
    if (c) {
      text(ctx, `${c.name}: ${c.job} · hunger ${Math.round(c.hunger)} · energy ${Math.round(c.energy)} · morale ${Math.round(c.morale)}`, x + 14, footY, 11, PALETTE.text);
    }
  } else if (state.selectedBuilding) {
    const b = state.buildings.find((v) => v.id === state.selectedBuilding);
    if (b) {
      const def = BUILDINGS[b.type];
      const staff = b.workers.length;
      text(ctx, `${b.name}: ${staff}/${def.jobs} workers · ${def.blurb}`, x + 14, footY, 11, PALETTE.text);
    }
  } else {
    text(ctx, 'Click a settler or a building for details.', x + 14, footY, 11, PALETTE.muted);
  }
}

function canAffordLocal(state, cost) {
  for (const [res, amount] of Object.entries(cost)) {
    if ((state.resources[res] || 0) < amount) return false;
  }
  return true;
}

function drawLogBar(ctx, state) {
  const { x, y, width, height } = LOGBAR;
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x, y, width, height, 8); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1; ctx.stroke();
  const lines = state.log.slice(-2);
  lines.forEach((line, i) => text(ctx, line, x + 12, y + 16 + i * 20, 12, i === lines.length - 1 ? PALETTE.text : PALETTE.muted));
  text(ctx, 'Keys: 1–0 build · Space pause · +/− speed · Esc cancel · Click the map to place', x + 12, y + height - 10, 10, PALETTE.dim);
  // Score, right side of the log bar.
  text(ctx, `Score ${state.score}`, x + width - 12, y + 16, 13, PALETTE.accent, 'right', true);
  text(ctx, state.gameOver ? 'The hollow is empty.' : 'Keep them fed. Winter is coming.', x + width - 12, y + 36, 11, PALETTE.muted, 'right');
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(12, 9, 7, 0.82)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, 290, 110, 700, 470, 12); ctx.fill();
  ctx.strokeStyle = PALETTE.accent; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'EMBERFALL HOLLOW', 640, 165, 40, PALETTE.accent, 'center', true);
  text(ctx, 'A colony sim in a winter valley', 640, 200, 17, PALETTE.text, 'center');
  const lines = [
    'Six founders light the old hearth with little more than axes and hope.',
    'Raise lumber camps, quarries and farms. Cook meals, saw planks,',
    'keep the huts warm — and bring the whole hollow through winter.',
    '',
    'HOW TO PLAY',
    '• Pick a building in the BUILD menu, then click the map to place it.',
    '• Settlers take jobs on their own; the kitchen needs a well nearby.',
    '• Farms sleep in winter; firewood keeps the huts warm.',
    '• Feed everyone each night. A hungry settler walks away.',
    '• Space pauses, 1–0 pick buildings, + / − change the speed.',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 240 + i * 24, line.startsWith('•') || line === 'HOW TO PLAY' ? 14 : 15, line === 'HOW TO PLAY' ? PALETTE.accent : PALETTE.text, 'center', line === 'HOW TO PLAY'));
  // Start button.
  ctx.fillStyle = PALETTE.accent;
  rr(ctx, 540, 500, 200, 48, 8); ctx.fill();
  text(ctx, 'FOUND THE HOLLOW', 640, 525, 17, '#241d17', 'center', true);
  text(ctx, `Best score: ${state.best}`, 640, 565, 12, PALETTE.muted, 'center');
}

function drawHelp(ctx, state) {
  ctx.fillStyle = 'rgba(12, 9, 7, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, 340, 150, 600, 380, 12); ctx.fill();
  ctx.strokeStyle = PALETTE.accent; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'HOW TO PLAY', 640, 190, 24, PALETTE.accent, 'center', true);
  const lines = [
    'Build: click a building in the BUILD menu (or press 1–0), then click a tile.',
    'Work: settlers walk to their workplace, work a cycle, then haul the yield',
    'to the old hearth. A kitchen turns 2 food + 1 herb into 2 meals; a workshop',
    'saws 3 wood into 2 planks; a tower keeps the wolves from your stores.',
    'Seasons: 8 days each. Farms yield nothing in winter, and every settler',
    'burns 1 wood a night for warmth. Granaries raise the food cap by 200.',
    'Needs: settlers eat at dusk (meals first). Hunger at zero for two days',
    'and a settler leaves. Travellers join when there is a free bed and food.',
    'Keys: Space pause · + / − speed · Esc cancel placement · ? this panel.',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 230 + i * 26, 14, PALETTE.text, 'center'));
  text(ctx, 'Click anywhere to close', 640, 490, 13, PALETTE.muted, 'center');
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(12, 9, 7, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, 340, 220, 600, 240, 12); ctx.fill();
  ctx.strokeStyle = PALETTE.bad; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'THE HOLLOW STANDS EMPTY', 640, 270, 26, PALETTE.bad, 'center', true);
  text(ctx, state.gameOverReason, 640, 310, 15, PALETTE.text, 'center');
  text(ctx, `Days survived: ${state.day} · Score: ${state.score} · Best: ${state.best}`, 640, 345, 14, PALETTE.muted, 'center');
  ctx.fillStyle = PALETTE.accent;
  rr(ctx, 540, 385, 200, 44, 8); ctx.fill();
  text(ctx, 'TRY AGAIN  (R)', 640, 408, 15, '#241d17', 'center', true);
}
