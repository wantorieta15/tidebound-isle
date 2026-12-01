// The screenshot scenes behind ?shot=start|play|storm|end. Each one plays the
// real rules forward from a fresh island for a fixed number of steps, steered
// by a simple autopilot — gather the nearest thing, craft when it can, eat
// and drink when low, strike sharks that come close, shelter in the storm —
// so the frame is what a short game really looks like, and the same seed
// always gives the same frame.
import { DAYLIGHT, DAY_LENGTH, PLAYER, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 48;
const STORM_LIMIT_SECONDS = 600;
const END_LIMIT_SECONDS = 900;

function nearestTarget(state, kind, caps) {
  let best = null;
  let bestD = Infinity;
  for (const r of state.resources) {
    if (r.hits <= 0) continue;
    if (kind && r.kind !== kind) continue;
    if (r.kind === 'pool' && !state.player.hasSpear) continue;
    // General foraging stops at a sensible stockpile instead of hoarding one
    // thing forever; an explicit wanted kind is never capped.
    if (!kind && caps) {
      const yk = { palm: 'wood', coconut: 'coconut', rock: 'stone', vine: 'fiber', pool: 'fish' }[r.kind];
      if (caps[yk] !== undefined && (state.player.inv[yk] ?? 0) >= caps[yk]) continue;
    }
    const dx = r.x - state.player.x;
    const dy = r.y - state.player.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = r; }
  }
  return best;
}

const BRAVE_CAPS = { coconut: 12, fish: 6, fiber: 12, wood: 20, stone: 10 };
const CARELESS_CAPS = { coconut: 40, fish: 6, fiber: 20, wood: 20, stone: 10 };

/** What the pilot is short of for its next craft, so it goes after that kind
 *  instead of endlessly picking the nearest coconut. */
function wantedKind(state) {
  const p = state.player;
  const inv = p.inv;
  const has = (kind) => state.structures.some((s) => s.kind === kind);
  if (!p.hasSpear) {
    if (inv.stone < 2) return 'rock';
    if (inv.wood < 3) return 'palm';
  }
  if (!has('campfire')) {
    if (inv.stone < 3) return 'rock';
    if (inv.wood < 5) return 'palm';
  }
  if (!has('hut')) {
    if (inv.fiber < 4) return 'vine';
    if (inv.wood < 8) return 'palm';
  }
  if (!has('barrel')) {
    if (inv.fiber < 2) return 'vine';
    if (inv.wood < 4) return 'palm';
  }
  return null;
}

function nearestStructure(state, kind) {
  let best = null;
  let bestD = Infinity;
  for (const s of state.structures) {
    if (s.kind !== kind) continue;
    const dx = s.x - state.player.x;
    const dy = s.y - state.player.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

/** Steer the castaway for one step. `careless` is a hurried pilot that never
 *  crafts, never eats or drinks and never seeks shelter — it gets caught, as
 *  a hurried player is, so the end scene really ends. */
function autopilot(world, careless) {
  const { state } = world;
  const p = state.player;
  const night = world.isNight();
  const inv = p.inv;
  const input = { dx: 0, dy: 0, gather: false, attack: false, craft: null, eat: false, drink: false, aimX: p.x, aimY: p.y };

  if (careless) {
    // Wander after the nearest thing, even in the storm and the dark.
    const target = nearestTarget(state, null, CARELESS_CAPS);
    if (!target) return input;
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    input.aimX = target.x;
    input.aimY = target.y;
    if (Math.hypot(dx, dy) < PLAYER.gatherRange) input.gather = true;
    else { input.dx = dx; input.dy = dy; }
    return input;
  }

  // Eat and drink when low.
  if (p.hunger < 55 && (inv.fish > 0 || inv.coconut > 0)) input.eat = true;
  const barrel = nearestStructure(state, 'barrel');
  if (p.thirst < 55 && barrel && barrel.water >= 1) input.drink = true;
  else if (p.thirst < 40 && inv.coconut > 0) input.eat = true;
  // Craft in order: spear, campfire, hut, barrel.
  if (inv.wood >= 3 && inv.stone >= 2 && !p.hasSpear) input.craft = 'spear';
  else if (inv.wood >= 5 && inv.stone >= 3 && !state.structures.some((s) => s.kind === 'campfire')) input.craft = 'campfire';
  else if (inv.wood >= 8 && inv.fiber >= 4 && !state.structures.some((s) => s.kind === 'hut')) input.craft = 'hut';
  else if (inv.wood >= 4 && inv.fiber >= 2 && !state.structures.some((s) => s.kind === 'barrel')) input.craft = 'barrel';

  // A shark close by: strike it if armed, else run for the fire.
  let threat = null;
  let threatD = Infinity;
  for (const sh of state.sharks) {
    const d = (sh.x - p.x) ** 2 + (sh.y - p.y) ** 2;
    if (d < threatD) { threatD = d; threat = sh; }
  }
  if (threat && threatD < 100 * 100) {
    input.aimX = threat.x;
    input.aimY = threat.y;
    if (p.hasSpear) input.attack = true;
    if (!p.hasSpear) {
      const fire = nearestStructure(state, 'campfire');
      if (fire) {
        input.dx = fire.x - p.x;
        input.dy = fire.y - p.y;
        return input;
      }
    }
    if (p.hasSpear) return input;
  }

  // In a storm, get to the hut; at night, stay by the fire.
  if (state.storm) {
    const hut = nearestStructure(state, 'hut');
    if (hut) {
      const d = Math.hypot(hut.x - p.x, hut.y - p.y);
      if (d > 50) {
        input.dx = hut.x - p.x;
        input.dy = hut.y - p.y;
        return input;
      }
    }
  } else if (night) {
    const fire = nearestStructure(state, 'campfire');
    if (fire) {
      const d = Math.hypot(fire.x - p.x, fire.y - p.y);
      if (d > 60) {
        input.dx = fire.x - p.x;
        input.dy = fire.y - p.y;
        return input;
      }
      const near = nearestTarget(state, null, BRAVE_CAPS);
      if (near && Math.hypot(near.x - p.x, near.y - p.y) < PLAYER.gatherRange + 10) {
        input.gather = true;
        input.aimX = near.x;
        input.aimY = near.y;
      }
      return input;
    }
  }
  const target = nearestTarget(state, wantedKind(state), BRAVE_CAPS);
  if (!target) return input;
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const d = Math.hypot(dx, dy);
  input.aimX = target.x;
  input.aimY = target.y;
  if (d < PLAYER.gatherRange) {
    input.gather = true;
    if (target.kind === 'pool' && p.hasSpear) input.attack = true;
  } else {
    input.dx = dx;
    input.dy = dy;
  }
  return input;
}

/**
 * Set `world` to the named scene (start, play, storm or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'storm' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { dx: 0, dy: 0 }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'storm') {
    // Play until the storm has been raging for 5 seconds (it arrives on day
    // 2), so the frame really shows it; the cap is only a safety net.
    let stormSteps = 0;
    for (let i = 0; i < STORM_LIMIT_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, autopilot(world, false), false);
      if (events & EVENT_OVER) break;
      if (world.state.storm) {
        stormSteps += 1;
        if (stormSteps >= 5 / STEP) break;
      }
    }
    const over = world.state.over;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  const seconds = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const careless = name === 'end';
  for (let i = 0; i < seconds / STEP; i += 1) {
    const events = world.step(STEP, autopilot(world, careless), false);
    if (events & EVENT_OVER) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
