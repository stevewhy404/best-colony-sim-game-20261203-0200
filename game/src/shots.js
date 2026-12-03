// Screenshot scenes for Emberfall Hollow: each one plays the real rules forward from
// a fresh valley for a fixed number of days, with a fixed settlement plan, so the
// frame is what a real game looks like at that point — and the same seed always
// gives the same frame. The cover opens the build menu over the map, as the bounty
// asks its screenshots to show.

import { BUILDINGS, MAP, STEP } from './config.js';
import { canPlace } from './world.js';
import { addResource, makeBuilding, newGame } from './state.js';
import { assignJobs } from './colonists.js';
import { stepGame } from './economy.js';

const NO_SOUND = () => {};

/** Place a finished building at (col, row) and staff it from the idle settlers. */
function raise(state, type, col, row) {
  const def = BUILDINGS[type];
  if (!canPlace(state.terrain, state.buildings, col, row, def.w, def.h)) return null;
  const b = makeBuilding(type, col, row);
  b.progress = 1;
  b.built = true;
  state.buildings.push(b);
  return b;
}

/** Stock the stores generously, as a thriving settlement would hold. */
function stock(state, stores) {
  for (const [res, amount] of Object.entries(stores)) {
    state.resources[res] = amount;
  }
}

/** Run the real simulation forward `days` whole days at the fixed step. */
function playDays(state, days) {
  const steps = Math.round((days * 48) / STEP);
  for (let i = 0; i < steps; i += 1) stepGame(state, STEP, NO_SOUND);
}

/** Arm the build menu with `type` at a free tile, so the ghost shows over the map. */
function openBuildMenu(state, type, col, row) {
  const def = BUILDINGS[type];
  const valid = canPlace(state.terrain, state.buildings, col, row, def.w, def.h);
  state.ghost = { type, name: def.name, w: def.w, h: def.h, col, row, valid };
  state.hoverTile = { col, row };
}

/** The thriving summer settlement: the cover. Day 14, build menu open on the farm. */
function stageCover(state) {
  raise(state, 'hut', 4, 2);
  raise(state, 'hut', 16, 2);
  raise(state, 'lumber', 2, 5);
  raise(state, 'quarry', 17, 5);
  raise(state, 'farm', 7, 10);
  raise(state, 'herb', 12, 10);
  raise(state, 'kitchen', 7, 3);
  raise(state, 'workshop', 13, 3);
  raise(state, 'well', 11, 5);
  raise(state, 'granary', 16, 10);
  raise(state, 'tower', 10, 2);
  stock(state, { wood: 86, stone: 54, food: 74, herbs: 22, planks: 18, meals: 14 });
  assignJobs(state);
  playDays(state, 13);
  state.day = 14;
  state.dayProgress = 0.45;
  openBuildMenu(state, 'farm', 14, 7);
  const farmer = state.colonists.find((c) => c.job === 'farmer');
  if (farmer) state.selectedColonist = farmer.id;
  return state;
}

/** The young settlement, day 6: first hut, first camp, first farm, workshop ghost. */
function stageBuild(state) {
  raise(state, 'hut', 4, 2);
  raise(state, 'lumber', 2, 5);
  raise(state, 'farm', 7, 10);
  raise(state, 'quarry', 17, 5);
  stock(state, { wood: 42, stone: 22, food: 34, herbs: 6, planks: 0, meals: 4 });
  assignJobs(state);
  playDays(state, 5);
  state.day = 6;
  state.dayProgress = 0.4;
  openBuildMenu(state, 'workshop', 13, 7);
  return state;
}

/** Deep winter, day 32: snow on the roofs, the kitchen steaming, firewood burning. */
function stageWinter(state) {
  raise(state, 'hut', 4, 2);
  raise(state, 'hut', 16, 2);
  raise(state, 'lumber', 2, 5);
  raise(state, 'quarry', 17, 5);
  raise(state, 'farm', 7, 10);
  raise(state, 'herb', 12, 10);
  raise(state, 'kitchen', 7, 3);
  raise(state, 'workshop', 13, 3);
  raise(state, 'well', 11, 5);
  raise(state, 'granary', 16, 10);
  raise(state, 'tower', 10, 2);
  stock(state, { wood: 120, stone: 60, food: 90, herbs: 18, planks: 24, meals: 20 });
  assignJobs(state);
  playDays(state, 31);
  state.day = 32;
  state.dayProgress = 0.5;
  openBuildMenu(state, 'kitchen', 4, 8);
  return state;
}

/** Harvest autumn, day 20: a farmer selected, the granary ghost over the plots. */
function stageHarvest(state) {
  raise(state, 'hut', 4, 2);
  raise(state, 'lumber', 2, 5);
  raise(state, 'farm', 7, 10);
  raise(state, 'farm', 13, 10);
  raise(state, 'herb', 17, 10);
  raise(state, 'kitchen', 7, 3);
  raise(state, 'workshop', 13, 3);
  raise(state, 'well', 11, 5);
  raise(state, 'quarry', 17, 5);
  stock(state, { wood: 64, stone: 40, food: 88, herbs: 16, planks: 10, meals: 12 });
  assignJobs(state);
  playDays(state, 19);
  state.day = 20;
  state.dayProgress = 0.55;
  openBuildMenu(state, 'granary', 5, 8);
  const farmer = state.colonists.find((c) => c.job === 'farmer');
  if (farmer) state.selectedColonist = farmer.id;
  return state;
}

const STAGES = { cover: stageCover, build: stageBuild, winter: stageWinter, harvest: stageHarvest };

/**
 * Set the game to the named scene (cover, build, winter or harvest; any other name
 * is the cover) and return the state ready to draw.
 */
export function stageShot(name, seed) {
  const state = newGame(seed);
  state.screen = 'play';
  // Staging plays the real rules forward, so the game must run while it does:
  // paused stays false until the scene is set, then freezes for the screenshot.
  state.paused = false;
  const stage = STAGES[name] || STAGES.cover;
  stage(state);
  state.paused = true;
  return state;
}

/** The shot names, in the order their screenshots are taken. */
export const SHOT_NAMES = ['cover', 'build', 'winter', 'harvest'];
