// Emberfall Hollow: every tuning number, colour and building definition in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const MAP = { cols: 22, rows: 14, tile: 40, x: 16, y: 64 };
export const PANEL = { x: 912, y: 64, width: 352, height: 560 };
export const TOPBAR = { height: 48 };
export const LOGBAR = { x: 16, y: 632, width: 880, height: 72 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;
/** Real seconds in one game day at speed 1. */
export const DAY_SECONDS = 48;
/** Days in each season; a year is four seasons. */
export const SEASON_DAYS = 8;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

/** A colonist's needs run 0..100. */
export const NEEDS = { hungerDrainPerDay: 34, energyDrainPerWorkHour: 9, moraleBase: 62 };

/** Terrain kinds on the map grid. */
export const TERRAIN = { GRASS: 0, MEADOW: 1, FOREST: 2, ROCK: 3, WATER: 4, CLEARING: 5 };

/**
 * Every building the player can place. cost is paid at placement; jobs is how many
 * colonists the building can employ; housing is how many colonists may live there.
 * produces names the resource a worker's completed work cycle adds, and chain names
 * the input a cycle consumes (kitchen and workshop turn one good into a better one).
 */
export const BUILDINGS = {
  hut: {
    name: 'Timber Hut', key: '1', w: 2, h: 2, jobs: 0, housing: 4,
    cost: { wood: 12 }, colour: '#b07a45', roof: '#8a5a2e',
    blurb: 'Houses 4 settlers. No roof, no rest.',
  },
  lumber: {
    name: 'Lumber Camp', key: '2', w: 2, h: 2, jobs: 2, housing: 0,
    cost: { wood: 14 }, colour: '#7d5a33', roof: '#5d4123',
    produces: 'wood', yieldPerCycle: 3, cycleSeconds: 4,
    blurb: 'Woodcutters fell the pine stands.',
  },
  quarry: {
    name: 'Stone Quarry', key: '3', w: 2, h: 2, jobs: 2, housing: 0,
    cost: { wood: 8, stone: 6 }, colour: '#8d8d94', roof: '#6b6b72',
    produces: 'stone', yieldPerCycle: 2, cycleSeconds: 5,
    blurb: 'Miners break granite for walls.',
  },
  farm: {
    name: 'Crop Farm', key: '4', w: 3, h: 2, jobs: 2, housing: 0,
    cost: { wood: 10 }, colour: '#c9a227', roof: '#a37f14',
    produces: 'food', yieldPerCycle: 4, cycleSeconds: 5, noYieldSeason: 'Winter',
    blurb: 'Wheat and roots. Sleeps under snow.',
  },
  herb: {
    name: 'Herb Garden', key: '5', w: 2, h: 2, jobs: 1, housing: 0,
    cost: { wood: 8, stone: 4 }, colour: '#5e8c4a', roof: '#466b36',
    produces: 'herbs', yieldPerCycle: 2, cycleSeconds: 4,
    blurb: 'Moonmint and feverfew for the kitchen.',
  },
  kitchen: {
    name: 'Hearth Kitchen', key: '6', w: 2, h: 2, jobs: 1, housing: 0,
    cost: { wood: 12, stone: 8 }, colour: '#c96f3b', roof: '#9c4f24',
    produces: 'meals', consumes: { food: 2, herbs: 1 }, yieldPerCycle: 3, cycleSeconds: 4,
    needsWell: true,
    blurb: 'Turns food + herbs into hearty meals.',
  },
  workshop: {
    name: 'Carpenter Workshop', key: '7', w: 2, h: 2, jobs: 1, housing: 0,
    cost: { wood: 12, stone: 6 }, colour: '#7a6a8c', roof: '#5c4f6d',
    produces: 'planks', consumes: { wood: 3 }, yieldPerCycle: 2, cycleSeconds: 5,
    blurb: 'Saws timber into planks for towers.',
  },
  well: {
    name: 'Stone Well', key: '8', w: 1, h: 1, jobs: 0, housing: 0,
    cost: { stone: 10 }, colour: '#7f9fb0', roof: '#5d7d8f',
    blurb: 'Sweet water. The kitchen needs one.',
  },
  granary: {
    name: 'Granary', key: '9', w: 2, h: 2, jobs: 0, housing: 0,
    cost: { wood: 16, stone: 10 }, colour: '#a88c4a', roof: '#82692f',
    storageBonus: { food: 200 },
    blurb: 'Stores +200 food against winter.',
  },
  tower: {
    name: 'Ember Tower', key: '0', w: 2, h: 2, jobs: 1, housing: 0,
    cost: { wood: 10, stone: 10, planks: 4 }, colour: '#9c4a3a', roof: '#7a3428',
    blurb: 'A watchfire that keeps wolves away.',
  },
};
export const BUILD_ORDER = ['hut', 'lumber', 'quarry', 'farm', 'herb', 'kitchen', 'workshop', 'well', 'granary', 'tower'];

export const RESOURCES = ['wood', 'stone', 'food', 'herbs', 'planks', 'meals'];
export const RESOURCE_LABEL = {
  wood: 'Wood', stone: 'Stone', food: 'Food', herbs: 'Herbs', planks: 'Planks', meals: 'Meals',
};
/** Canvas-drawn glyphs (no emoji font needed): each resource gets a tiny shape + letter. */
export const RESOURCE_GLYPH = {
  wood: { shape: 'log', colour: '#8a5a2e' },
  stone: { shape: 'rock', colour: '#8d8d94' },
  food: { shape: 'wheat', colour: '#c9a227' },
  herbs: { shape: 'leaf', colour: '#5e8c4a' },
  planks: { shape: 'plank', colour: '#7a6a8c' },
  meals: { shape: 'pot', colour: '#c96f3b' },
};

/** Founding settlers: names, cloak colours and starting skills. */
export const FOUNDERS = [
  { name: 'Mira', colour: '#d94f4f', skill: 'farmer' },
  { name: 'Tomas', colour: '#4f7dd9', skill: 'woodcutter' },
  { name: 'Sef', colour: '#4fd9a0', skill: 'miner' },
  { name: 'Lina', colour: '#d9a44f', skill: 'cook' },
  { name: 'Bram', colour: '#9c6fd9', skill: 'carpenter' },
  { name: 'Oda', colour: '#d94fa8', skill: 'herbalist' },
];
export const WANDERER_NAMES = [
  'Ash', 'Bryn', 'Cora', 'Dain', 'Elowen', 'Fen', 'Greta', 'Hollis', 'Ivo', 'Juniper',
  'Kell', 'Maren', 'Nils', 'Petra', 'Quill', 'Rowan', 'Sable', 'Tamsin', 'Ulric', 'Wren',
];
export const WANDERER_COLOURS = ['#e07b39', '#39a0e0', '#7bc043', '#c0437b', '#43c0b0', '#b043c0'];

export const START_RESOURCES = { wood: 30, stone: 14, food: 26, herbs: 4, planks: 0, meals: 2 };
export const STORAGE_CAP = { wood: 120, stone: 120, food: 100, herbs: 60, planks: 80, meals: 60 };

export const PALETTE = {
  backdrop: '#171310',
  panel: '#241d17',
  panelEdge: '#4a3d2e',
  topbar: '#241d17',
  text: '#f2e8d5',
  muted: '#b3a58c',
  dim: '#7d7261',
  accent: '#e8a33d',
  good: '#7bc043',
  bad: '#e05a4e',
  warn: '#e8c33d',
  grass: '#5d7a3a',
  grassDark: '#526f33',
  meadow: '#7a9a4a',
  clearing: '#8a7a4a',
  forest: '#3d5c2a',
  rock: '#6f6f78',
  water: '#3d6f8a',
  path: '#9a7d55',
  night: 'rgba(10, 14, 40, 0.38)',
  snow: 'rgba(240, 244, 250, 0.24)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'emberfall-hollow.best';
export const SAVE_KEY = 'emberfall-hollow.save';
export const MAP_SEED = 20261203;
