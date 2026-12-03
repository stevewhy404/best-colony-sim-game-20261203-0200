// The valley: terrain generation, the tile grid, and placement rules for Emberfall Hollow.
// The map is a fixed grid of tiles; buildings sit on rectangles of it, and the centre
// clearing holds the old hearth the founders gather around.

import { MAP, TERRAIN } from './config.js';
import { mulberry32, randChance, randInt } from './random.js';

/** Build the terrain grid from `seed`: meadows, pine stands, granite outcrops, one pond. */
export function generateTerrain(seed) {
  const rng = mulberry32(seed);
  const grid = [];
  for (let r = 0; r < MAP.rows; r += 1) {
    const row = [];
    for (let c = 0; c < MAP.cols; c += 1) row.push(TERRAIN.GRASS);
    grid.push(row);
  }
  // Meadow patches: soft, fertile ground where farms thrive.
  for (let i = 0; i < 5; i += 1) {
    const cx = randInt(rng, 2, MAP.cols - 3);
    const cy = randInt(rng, 2, MAP.rows - 3);
    for (let r = 0; r < MAP.rows; r += 1) {
      for (let c = 0; c < MAP.cols; c += 1) {
        const d = Math.abs(c - cx) + Math.abs(r - cy);
        if (d <= 2 && randChance(rng, 0.75)) grid[r][c] = TERRAIN.MEADOW;
      }
    }
  }
  // Pine stands: forest tiles that lumber camps harvest.
  for (let i = 0; i < 6; i += 1) {
    const cx = randInt(rng, 1, MAP.cols - 2);
    const cy = randInt(rng, 1, MAP.rows - 2);
    for (let r = 0; r < MAP.rows; r += 1) {
      for (let c = 0; c < MAP.cols; c += 1) {
        const d = Math.abs(c - cx) + Math.abs(r - cy);
        if (d <= 2 && randChance(rng, 0.7)) grid[r][c] = TERRAIN.FOREST;
      }
    }
  }
  // Granite outcrops for the quarry.
  for (let i = 0; i < 3; i += 1) {
    const cx = randInt(rng, 1, MAP.cols - 2);
    const cy = randInt(rng, 1, MAP.rows - 2);
    for (let r = 0; r < MAP.rows; r += 1) {
      for (let c = 0; c < MAP.cols; c += 1) {
        if (Math.abs(c - cx) + Math.abs(r - cy) <= 1 && randChance(rng, 0.85)) grid[r][c] = TERRAIN.ROCK;
      }
    }
  }
  // One pond, tucked in a corner.
  const px = randInt(rng, 1, 3);
  const py = randInt(rng, MAP.rows - 4, MAP.rows - 3);
  for (let r = py; r < py + 2; r += 1) {
    for (let c = px; c < px + 3; c += 1) grid[r][c] = TERRAIN.WATER;
  }
  // The centre clearing stays open: the founders' hearth.
  const cc = Math.floor(MAP.cols / 2);
  const cr = Math.floor(MAP.rows / 2);
  for (let r = cr - 1; r <= cr + 1; r += 1) {
    for (let c = cc - 2; c <= cc + 1; c += 1) grid[r][c] = TERRAIN.CLEARING;
  }
  return grid;
}

/** Pixel centre of tile (col, row). */
export function tileCentre(col, row) {
  return { x: MAP.x + col * MAP.tile + MAP.tile / 2, y: MAP.y + row * MAP.tile + MAP.tile / 2 };
}

/** Tile coordinates under a map pixel, or null when the pixel is off the map. */
export function pixelToTile(px, py) {
  const col = Math.floor((px - MAP.x) / MAP.tile);
  const row = Math.floor((py - MAP.y) / MAP.tile);
  if (col < 0 || col >= MAP.cols || row < 0 || row >= MAP.rows) return null;
  return { col, row };
}

/**
 * Whether a building of `w` by `h` tiles fits at (col, row): inside the map, not on
 * water, and not overlapping another building. Forest and rock are cleared by building.
 */
export function canPlace(terrain, buildings, col, row, w, h) {
  if (col < 0 || row < 0 || col + w > MAP.cols || row + h > MAP.rows) return false;
  for (let r = row; r < row + h; r += 1) {
    for (let c = col; c < col + w; c += 1) {
      if (terrain[r][c] === TERRAIN.WATER) return false;
    }
  }
  for (const b of buildings) {
    if (col < b.col + b.w && col + w > b.col && row < b.row + b.h && row + h > b.row) return false;
  }
  return true;
}

/** The building covering tile (col, row), if any. */
export function buildingAt(buildings, col, row) {
  for (const b of buildings) {
    if (col >= b.col && col < b.col + b.w && row >= b.row && row < b.row + b.h) return b;
  }
  return null;
}

/** The first free rectangle of `w` by `h` tiles near the centre clearing, or null. */
export function findOpenSpot(terrain, buildings, w, h) {
  const cc = Math.floor(MAP.cols / 2);
  const cr = Math.floor(MAP.rows / 2);
  const spots = [];
  for (let r = 0; r <= MAP.rows - h; r += 1) {
    for (let c = 0; c <= MAP.cols - w; c += 1) spots.push({ col: c, row: r });
  }
  spots.sort((a, b) => {
    const da = Math.abs(a.col + w / 2 - cc) + Math.abs(a.row + h / 2 - cr);
    const db = Math.abs(b.col + w / 2 - cc) + Math.abs(b.row + h / 2 - cr);
    return da - db;
  });
  for (const s of spots) {
    if (canPlace(terrain, buildings, s.col, s.row, w, h)) return s;
  }
  return null;
}
