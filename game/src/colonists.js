// Settler behaviour: where they walk, what they do when they get there, and how
// their needs rise and fall. A colonist is a tiny state machine: idle, toWork, working,
// hauling (carrying the yield home to the hearth), resting, or leaving.

import { BUILDINGS, DAY_SECONDS, MAP, NEEDS } from './config.js';
import { tileCentre } from './world.js';
import { addLog, addResource, hasWell, seasonOf } from './state.js';

const JOB_FOR_SKILL = {
  woodcutter: 'lumber', miner: 'quarry', farmer: 'farm',
  herbalist: 'herb', cook: 'kitchen', carpenter: 'workshop', guard: 'tower',
};

/** Give every idle colonist the best open job: their skill first, then any vacancy. */
export function assignJobs(state) {
  const open = [];
  for (const b of state.buildings) {
    if (!b.built) continue;
    const def = BUILDINGS[b.type];
    const free = def.jobs - b.workers.length;
    for (let i = 0; i < free; i += 1) open.push(b);
  }
  // Skill matches first so founders do what they are good at. Sleepers are left alone.
  const asleep = (c) => c.state === 'resting' || c.state === 'toRest';
  const idles = state.colonists.filter((c) => c.job === 'idle' && c.state !== 'leaving' && !asleep(c));
  for (const c of idles) {
    const wanted = JOB_FOR_SKILL[c.skill];
    const match = open.find((b) => b.type === wanted);
    if (match) {
      takeJob(state, c, match);
      open.splice(open.indexOf(match), 1);
    }
  }
  for (const c of state.colonists.filter((x) => x.job === 'idle' && x.state !== 'leaving' && !asleep(x))) {
    const b = open.shift();
    if (!b) break;
    takeJob(state, c, b);
  }
}

function takeJob(state, colonist, building) {
  colonist.job = jobName(building.type);
  colonist.workplaceId = building.id;
  building.workers.push(colonist.id);
  colonist.state = 'toWork';
  colonist.stateTimer = 0;
  sendTo(state, colonist, building);
}

/** The job label a building gives its workers. */
export function jobName(type) {
  return {
    lumber: 'woodcutter', quarry: 'miner', farm: 'farmer', herb: 'herbalist',
    kitchen: 'cook', workshop: 'carpenter', tower: 'guard',
  }[type] || 'idle';
}

/** Point a colonist at a building's front door (a tile just outside its walls). */
export function sendTo(state, colonist, building) {
  const door = tileCentre(building.col + Math.floor(building.w / 2), building.row + building.h);
  colonist.tx = Math.min(MAP.x + MAP.cols * MAP.tile - 8, Math.max(MAP.x + 8, door.x));
  colonist.ty = Math.min(MAP.y + MAP.rows * MAP.tile - 8, Math.max(MAP.y + 8, door.y));
}

/** Send a colonist home to the hearth to deposit a haul. */
export function sendHome(state, colonist) {
  const home = tileCentre(state.hearth.col + 1, state.hearth.row);
  colonist.tx = home.x;
  colonist.ty = home.y;
}

/** Send a colonist to their nearest hut to sleep through the night. */
export function sendToRest(state, colonist) {
  const huts = state.buildings.filter((b) => b.type === 'hut' && b.built);
  let hut = null;
  let best = Infinity;
  for (const h of huts) {
    const spot = tileCentre(h.col, h.row);
    const d = Math.hypot(spot.x - colonist.x, spot.y - colonist.y);
    if (d < best) { best = d; hut = h; }
  }
  if (hut) {
    const spot = tileCentre(hut.col, hut.row);
    colonist.tx = spot.x;
    colonist.ty = spot.y;
  } else {
    sendHome(state, colonist);
  }
}

/** Walk toward the target; true when arrived. */
function walkToward(colonist, dt) {
  const dx = colonist.tx - colonist.x;
  const dy = colonist.ty - colonist.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 3) return true;
  const step = colonist.speed * dt;
  const ratio = Math.min(1, step / dist);
  colonist.x += dx * ratio;
  colonist.y += dy * ratio;
  colonist.walkPhase += dt * 10;
  return false;
}

/**
 * One fixed step of behaviour for every colonist: move, work, haul, eat and sleep.
 * `onSound` is called with a sound name when an audible moment happens.
 */
export function stepColonists(state, dt, onSound) {
  const night = state.dayProgress > 0.78;
  const season = seasonOf(state);
  for (const c of state.colonists) {
    // Needs tick down with the day; work and the cold drain energy faster.
    c.hunger = Math.max(0, c.hunger - (NEEDS.hungerDrainPerDay / DAY_SECONDS) * dt);
    if (c.state === 'working') c.energy = Math.max(0, c.energy - dt * 0.4);
    if (season.name === 'Winter') c.energy = Math.max(0, c.energy - dt * 0.12);

    if (c.state === 'leaving') {
      c.tx = MAP.x - 30;
      c.ty = c.y;
      if (walkToward(c, dt)) c.gone = true;
      continue;
    }
    if (c.state === 'arriving') {
      if (walkToward(c, dt)) {
        c.state = 'idle';
        addLog(state, `${c.name} joins Emberfall Hollow.`);
        state.stats.travellersJoined += 1;
        onSound('join');
      }
      continue;
    }

    // Night: everyone but the guard goes home to sleep.
    if (night && c.job !== 'guard' && c.state !== 'resting' && c.state !== 'toRest') {
      c.state = 'toRest';
      sendToRest(state, c);
    }
    if (c.state === 'toRest') {
      if (walkToward(c, dt)) { c.state = 'resting'; c.stateTimer = 0; }
      continue;
    }
    if (c.state === 'resting') {
      c.energy = Math.min(100, c.energy + dt * 8);
      c.stateTimer += dt;
      if (!night || c.energy >= 99) {
        c.state = c.job === 'idle' ? 'idle' : 'toWork';
        if (c.workplaceId) {
          const b = state.buildings.find((x) => x.id === c.workplaceId);
          if (b) sendTo(state, c, b);
        }
      }
      continue;
    }

    if (c.state === 'idle') {
      // Idle settlers drift to the hearth and wait for a job.
      if (Math.hypot(c.tx - c.x, c.ty - c.y) > 6) walkToward(c, dt);
      continue;
    }
    if (c.state === 'toWork') {
      if (walkToward(c, dt)) { c.state = 'working'; c.workTimer = 0; }
      continue;
    }
    if (c.state === 'working') {
      const b = state.buildings.find((x) => x.id === c.workplaceId);
      if (!b || !b.built) { c.job = 'idle'; c.workplaceId = null; c.state = 'idle'; continue; }
      const def = BUILDINGS[b.type];
      if (b.type === 'tower') { c.workTimer = 0; continue; } // the guard watches
      if (def.noYieldSeason === season.name) { c.workTimer = 0; continue; } // snowed-in fields
      let cycle = def.cycleSeconds;
      if (b.type === 'kitchen' && !hasWell(state)) cycle *= 2;
      c.workTimer += dt;
      if (c.workTimer >= cycle) {
        c.workTimer = 0;
        if (def.consumes) {
          let ok = true;
          for (const [res, amount] of Object.entries(def.consumes)) {
            if ((state.resources[res] || 0) < amount) ok = false;
          }
          if (!ok) continue; // nothing to cook or saw with
          for (const [res, amount] of Object.entries(def.consumes)) state.resources[res] -= amount;
          if (b.type === 'kitchen') state.stats.mealsServed += def.yieldPerCycle;
        }
        c.carrying = def.produces;
        c.state = 'hauling';
        sendHome(state, c);
        onSound('chop');
      }
      continue;
    }
    if (c.state === 'hauling') {
      if (walkToward(c, dt)) {
        const def = BUILDINGS[state.buildings.find((x) => x.id === c.workplaceId)?.type || 'lumber'];
        if (c.carrying && def) addResource(state, c.carrying, def.yieldPerCycle || 1);
        c.carrying = null;
        c.state = c.job === 'idle' ? 'idle' : 'toWork';
        if (c.workplaceId) {
          const b = state.buildings.find((x) => x.id === c.workplaceId);
          if (b) sendTo(state, c, b);
        }
      }
      continue;
    }
  }
  // The starving and the hopeless walk away; the fed and rested stay.
  for (const c of state.colonists) {
    if (c.hunger <= 0) {
      c.daysStarving += dt / 48;
      c.morale = Math.max(0, c.morale - dt * 0.4);
      if (c.daysStarving > 2 && c.state !== 'leaving') {
        c.state = 'leaving';
        addLog(state, `${c.name} leaves, hungry and unheard.`);
        onSound('leave');
      }
    } else {
      c.daysStarving = 0;
      c.morale = Math.min(100, c.morale + dt * 0.15);
    }
  }
  state.colonists = state.colonists.filter((c) => !c.gone);
}

/** Feed the settlement at the end of a day: meals first, then raw food. */
export function feedColonists(state) {
  let fed = 0;
  for (const c of state.colonists) {
    if (state.resources.meals >= 1) {
      state.resources.meals -= 1;
      c.hunger = Math.min(100, c.hunger + 42);
      fed += 1;
    } else if (state.resources.food >= 1) {
      state.resources.food -= 1;
      c.hunger = Math.min(100, c.hunger + 30);
      fed += 1;
    }
  }
  return fed;
}
