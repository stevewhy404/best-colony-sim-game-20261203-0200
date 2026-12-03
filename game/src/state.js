// The settlement's state: one plain object the loop owns, plus the helpers that
// found it, staff it and keep its numbers inside their caps. No rendering here.

import {
  BUILDINGS, FOUNDERS, MAP_SEED, SEASONS, SEASON_DAYS, START_RESOURCES, STORAGE_CAP,
} from './config.js';
import { generateTerrain, tileCentre } from './world.js';
import { mulberry32, randPick } from './random.js';

let nextColonistId = 1;
let nextBuildingId = 1;

/** A fresh settlement: the founders, starting stores, and an empty valley. */
export function newGame(seed = MAP_SEED) {
  nextColonistId = 1;
  nextBuildingId = 1;
  const rng = mulberry32(seed);
  const state = {
    seed,
    rng,
    terrain: generateTerrain(seed),
    buildings: [],
    colonists: [],
    resources: { ...START_RESOURCES },
    day: 1,
    dayProgress: 0.25,
    year: 1,
    speed: 1,
    paused: false,
    muted: false,
    score: 0,
    best: 0,
    gameOver: false,
    gameOverReason: '',
    log: [],
    eventCooldown: 2,
    stats: { built: 0, mealsServed: 0, wintersSurvived: 0, travellersJoined: 0 },
    screen: 'title',
    selectedBuilding: null,
    selectedColonist: null,
    ghost: null,
    hoverTile: null,
    showHelp: false,
    // The old hearth at the centre clearing: the deposit point for every haul.
    hearth: { col: Math.floor(22 / 2) - 1, row: Math.floor(14 / 2) },
  };
  for (const founder of FOUNDERS) {
    const home = tileCentre(state.hearth.col + 1, state.hearth.row);
    state.colonists.push(makeColonist(state, founder.name, founder.colour, founder.skill, home.x, home.y));
  }
  addLog(state, 'Six founders light the old hearth. Emberfall Hollow begins.');
  addLog(state, 'Build a Lumber Camp and a Farm before the first winter.');
  return state;
}

/** One settler, standing at (x, y), with full needs and no job yet. */
export function makeColonist(state, name, colour, skill, x, y) {
  const c = {
    id: nextColonistId,
    name,
    colour,
    skill,
    x,
    y,
    tx: x,
    ty: y,
    speed: 46 + state.rng() * 14,
    job: 'idle',
    workplaceId: null,
    homeId: null,
    hunger: 92,
    energy: 88,
    morale: 66,
    carrying: null,
    workTimer: 0,
    walkPhase: state.rng() * Math.PI * 2,
    state: 'idle',
    stateTimer: 0,
    daysStarving: 0,
  };
  nextColonistId += 1;
  return c;
}

/** A new arrival, named from the wanderer pool, walking in from the map edge. */
export function makeWanderer(state) {
  const names = ['Ash', 'Bryn', 'Cora', 'Dain', 'Elowen', 'Fen', 'Greta', 'Hollis', 'Ivo', 'Juniper',
    'Kell', 'Maren', 'Nils', 'Petra', 'Quill', 'Rowan', 'Sable', 'Tamsin', 'Ulric', 'Wren'];
  const colours = ['#e07b39', '#39a0e0', '#7bc043', '#c0437b', '#43c0b0', '#b043c0'];
  const taken = new Set(state.colonists.map((c) => c.name));
  const name = names.find((n) => !taken.has(n)) || `Settler ${state.colonists.length + 1}`;
  const colour = randPick(state.rng, colours);
  const edge = tileCentre(0, 0);
  const c = makeColonist(state, name, colour, 'hauler', edge.x, edge.y);
  c.state = 'arriving';
  return c;
}

/** A building record, under construction until its workers finish it. */
export function makeBuilding(type, col, row) {
  const def = BUILDINGS[type];
  const b = {
    id: nextBuildingId,
    type,
    name: def.name,
    col,
    row,
    w: def.w,
    h: def.h,
    progress: 0,
    built: false,
    workers: [],
    damage: 0,
  };
  nextBuildingId += 1;
  return b;
}

/** Add `amount` of `resource`, clamped to the storage cap (granaries raise food). */
export function addResource(state, resource, amount) {
  const cap = storageCap(state, resource);
  state.resources[resource] = Math.max(0, Math.min(cap, (state.resources[resource] || 0) + amount));
  return state.resources[resource];
}

/** The storage cap for a resource, counting granaries for food. */
export function storageCap(state, resource) {
  let cap = STORAGE_CAP[resource];
  if (resource === 'food') {
    for (const b of state.buildings) {
      if (b.type === 'granary' && b.built) cap += BUILDINGS.granary.storageBonus.food;
    }
  }
  return cap;
}

/** True when the stores can pay `cost` (an object of resource: amount). */
export function canAfford(state, cost) {
  for (const [res, amount] of Object.entries(cost)) {
    if ((state.resources[res] || 0) < amount) return false;
  }
  return true;
}

/** Pay `cost` from the stores; callers check canAfford first. */
export function payCost(state, cost) {
  for (const [res, amount] of Object.entries(cost)) state.resources[res] -= amount;
}

/** The season name for the current day, and the day inside that season. */
export function seasonOf(state) {
  const dayInYear = (state.day - 1) % (SEASON_DAYS * 4);
  const index = Math.floor(dayInYear / SEASON_DAYS);
  return { name: SEASONS[index], index, dayInSeason: (dayInYear % SEASON_DAYS) + 1 };
}

/** Housing capacity: huts built, minus settlers. Negative means settlers sleep rough. */
export function housing(state) {
  let beds = 0;
  for (const b of state.buildings) {
    if (b.type === 'hut' && b.built) beds += BUILDINGS.hut.housing;
  }
  return { beds, used: state.colonists.length, free: beds - state.colonists.length };
}

/** Whether any well stands, built: the kitchen needs one to cook at full speed. */
export function hasWell(state) {
  return state.buildings.some((b) => b.type === 'well' && b.built);
}

/** Whether any Ember Tower stands, built: wolves keep their distance. */
export function hasTower(state) {
  return state.buildings.some((b) => b.type === 'tower' && b.built);
}

/** Append a line to the event log, keeping the last 40. */
export function addLog(state, text) {
  state.log.push(`Day ${state.day} — ${text}`);
  if (state.log.length > 40) state.log.shift();
}

/** The settlement's score: people, buildings and days survived. */
export function computeScore(state) {
  const built = state.buildings.filter((b) => b.built).length;
  return state.colonists.length * 12 + built * 6 + state.day * 3 + state.stats.mealsServed;
}
