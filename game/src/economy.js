// The turning year: day and season advance, buildings rise, events arrive, and the
// settlement either endures the winter or falls apart. One fixed step at a time.

import { BUILDINGS, DAY_SECONDS, SEASON_DAYS } from './config.js';
import { findOpenSpot, tileCentre } from './world.js';
import {
  addLog, addResource, computeScore, hasTower, housing, makeWanderer, seasonOf,
} from './state.js';
import { assignJobs, feedColonists, stepColonists } from './colonists.js';

/** Advance the whole simulation by `dt` seconds of game time. */
export function stepGame(state, dt, onSound) {
  if (state.paused || state.gameOver || state.screen !== 'play') return;
  state.dayProgress += dt / DAY_SECONDS;
  if (state.dayProgress >= 1) {
    state.dayProgress -= 1;
    endOfDay(state, onSound);
  }
  stepConstruction(state, dt, onSound);
  stepColonists(state, dt, onSound);
  assignJobs(state);
  state.score = computeScore(state);
  if (state.best < state.score) state.best = state.score;
  if (state.colonists.length === 0 && !state.gameOver) {
    state.gameOver = true;
    state.gameOverReason = 'The last settler walked away. Emberfall Hollow stands empty.';
    addLog(state, state.gameOverReason);
    onSound('gameover');
  }
}

/** Builders raise a scaffold into a finished building; workers pitch in. */
function stepConstruction(state, dt, onSound) {
  for (const b of state.buildings) {
    if (b.built) continue;
    // A nearby idle colonist lends a hand, doubling the pace.
    const helpers = state.colonists.filter((c) => c.state === 'idle').length;
    b.progress += (dt / 6) * (helpers > 0 ? 1.6 : 1);
    if (b.progress >= 1) {
      b.progress = 1;
      b.built = true;
      state.stats.built += 1;
      addLog(state, `The ${b.name} stands finished.`);
      onSound('build');
    }
  }
}

/** What happens when the sun sets on a day: food, firewood, events, seasons. */
function endOfDay(state, onSound) {
  state.day += 1;
  const season = seasonOf(state);
  const fed = feedColonists(state);
  if (fed < state.colonists.length) {
    addLog(state, `Supper ran short: ${state.colonists.length - fed} settler(s) went hungry.`);
  }
  // Winter burns firewood to keep the huts warm.
  if (season.name === 'Winter') {
    const burn = state.colonists.length;
    if (state.resources.wood >= burn) {
      state.resources.wood -= burn;
    } else {
      addLog(state, 'No firewood for the cold night. Everyone shivers.');
      for (const c of state.colonists) c.morale = Math.max(0, c.morale - 12);
    }
  }
  // A season turns: note it, and count winters survived.
  if (season.dayInSeason === 1) {
    addLog(state, `${season.name} comes to the valley.`);
    if (season.name === 'Spring') {
      state.stats.wintersSurvived += 1;
      addLog(state, `The hollow survived another winter — ${state.stats.wintersSurvived} so far.`);
      onSound('season');
    }
  }
  maybeEvent(state, onSound);
}

/** One random event a day, at most: travellers, storms, wolves, luck. */
function maybeEvent(state, onSound) {
  state.eventCooldown -= 1;
  if (state.eventCooldown > 0) return;
  state.eventCooldown = 2 + Math.floor(state.rng() * 2);
  const roll = state.rng();
  const homes = housing(state);
  if (roll < 0.24 && homes.free > 0 && state.colonists.length < 14) {
    const w = makeWanderer(state);
    state.colonists.push(w);
    addLog(state, `A traveller, ${w.name}, walks in from the pine road.`);
    return;
  }
  if (roll < 0.38) {
    const farms = state.buildings.filter((b) => b.type === 'farm' && b.built);
    if (farms.length > 0) {
      const farm = farms[Math.floor(state.rng() * farms.length)];
      farm.damage = 1;
      addLog(state, 'A hard storm tears at the farm plots. The harvest will be thin.');
      onSound('storm');
      return;
    }
  }
  if (roll < 0.5 && !hasTower(state) && state.day > 4) {
    const lost = Math.min(6, state.resources.food);
    state.resources.food -= lost;
    addLog(state, `Wolves raid the stores at dusk and drag off ${lost} food. A tower would stop them.`);
    onSound('wolf');
    return;
  }
  if (roll < 0.62) {
    const gift = 4 + Math.floor(state.rng() * 6);
    addResource(state, 'wood', gift);
    addLog(state, `A fallen pine is found on the ridge: +${gift} wood.`);
    return;
  }
  if (roll < 0.72 && state.resources.stone >= 6) {
    state.resources.stone -= 6;
    addResource(state, 'food', 10);
    addLog(state, 'A passing trader swaps 6 stone for 10 food.');
    return;
  }
  if (roll < 0.8) {
    addLog(state, 'Clear skies. The settlers hum while they work.');
    for (const c of state.colonists) c.morale = Math.min(100, c.morale + 6);
  }
}

/** The map edge a new arrival walks in from. */
export function arrivalPoint() {
  return tileCentre(0, 7);
}
