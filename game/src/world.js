// Tidebound Isle — the island and its rules, pure simulation, no DOM.
// Everything the game does lives here: the seeded island, the castaway's
// needs, gathering and crafting, sharks, storms, day and night. The renderer
// only paints this state; nothing here reads the clock, the network or any
// unseeded randomness, so two runs from the same seed step to the same state,
// bit for bit.
import {
  CRAFT, DAY_LENGTH, DAYLIGHT, EAT, NEEDS, PLAYER, RESOURCE, STEP, WORLD, SHARK,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1 << 0; // the castaway was hurt
export const EVENT_OVER = 1 << 1; // the castaway died
export const EVENT_GATHER = 1 << 2;
export const EVENT_CRAFT = 1 << 3;
export const EVENT_EAT = 1 << 4;
export const EVENT_DRINK = 1 << 5;
export const EVENT_SHARK_DOWN = 1 << 6;
export const EVENT_DAY = 1 << 7; // a new day dawned
export const EVENT_STORM = 1 << 8; // a storm started or stopped

const KIND_PALM = 'palm';
const KIND_COCONUT = 'coconut';
const KIND_ROCK = 'rock';
const KIND_VINE = 'vine';
const KIND_POOL = 'pool';

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const state = {
    tick: 0,
    time: 0, // seconds since the run began
    day: 1,
    over: false,
    score: 0,
    gathered: { wood: 0, stone: 0, coconut: 0, fiber: 0, fish: 0 },
    crafted: 0,
    sharksDown: 0,
    storm: false,
    stormTimer: 0,
    nextStormAt: 0,
    message: '',
    messageTimer: 0,
    player: {
      x: WORLD.width / 2, y: WORLD.height / 2, dir: 1, moving: false, wading: false,
      health: NEEDS.maxHealth, hunger: NEEDS.maxHunger, thirst: NEEDS.maxThirst,
      gatherTimer: 0, attackTimer: 0, swing: 0, swingAngle: 0, hurtTimer: 0,
      hasSpear: false,
      inv: { wood: 0, stone: 0, coconut: 0, fiber: 0, fish: 0 },
    },
    resources: [],
    structures: [], // { kind: 'campfire' | 'hut' | 'barrel', x, y, water }
    sharks: [],
    sharkTimer: 0,
    lagoon: { x: 0, y: 0, rx: 0, ry: 0 },
    pools: [], // tide pools are resources of kind 'pool'; this holds their water
    shells: [], // { x, y, tint } decoration, placed at gen time
    patches: [], // { x, y, r, shade } ground variation, placed at gen time
  };

  function say(text) {
    state.message = text;
    state.messageTimer = 3.5;
  }

  function inLagoon(x, y) {
    const dx = (x - state.lagoon.x) / state.lagoon.rx;
    const dy = (y - state.lagoon.y) / state.lagoon.ry;
    return dx * dx + dy * dy < 1;
  }

  function onSand(x, y) {
    // The beach is a ring: outside the grass ellipse, inside the world edge.
    const dx = (x - WORLD.width / 2) / (WORLD.width * 0.44);
    const dy = (y - WORLD.height / 2) / (WORLD.height * 0.42);
    return dx * dx + dy * dy > 1;
  }

  function placeClear(x, y, minGap) {
    for (const r of state.resources) {
      if (dist2(x, y, r.x, r.y) < minGap * minGap) return false;
    }
    if (dist2(x, y, WORLD.width / 2, WORLD.height / 2) < 120 * 120) return false;
    return true;
  }

  function gen() {
    state.lagoon = {
      x: WORLD.width * (0.20 + random() * 0.10),
      y: WORLD.height * (0.62 + random() * 0.10),
      rx: 260 + random() * 70,
      ry: 150 + random() * 40,
    };
    for (let i = 0; i < 40; i += 1) {
      state.patches.push({
        x: random() * WORLD.width, y: random() * WORLD.height,
        r: 60 + random() * 140, shade: random(),
      });
    }
    for (let i = 0; i < 90; i += 1) {
      state.shells.push({
        x: random() * WORLD.width, y: random() * WORLD.height,
        tint: ['#f2e6c8', '#e8b8c0', '#d8d2e8', '#ffffff'][Math.floor(random() * 4)],
      });
    }
    const scatter = (kind, count, gap, where) => {
      let placed = 0;
      let guard = 0;
      while (placed < count && guard < count * 40) {
        guard += 1;
        const x = 60 + random() * (WORLD.width - 120);
        const y = 60 + random() * (WORLD.height - 120);
        if (where === 'land' && (inLagoon(x, y) || onSand(x, y))) continue;
        if (where === 'sand' && !onSand(x, y)) continue;
        if (where === 'shore' && !(onSand(x, y) || inLagoon(x, y))) continue;
        if (!placeClear(x, y, gap)) continue;
        const spec = RESOURCE[kind];
        state.resources.push({
          kind, x, y, hits: spec.hits, maxHits: spec.hits,
          radius: spec.radius, regrow: 0, phase: random() * 6.28, sway: random(),
        });
        placed += 1;
      }
    };
    scatter(KIND_PALM, 52, 84, 'land');
    scatter(KIND_COCONUT, 24, 90, 'land');
    scatter(KIND_ROCK, 14, 84, 'land');
    scatter(KIND_ROCK, 12, 84, 'shore');
    scatter(KIND_VINE, 80, 48, 'land');
    scatter(KIND_POOL, 14, 120, 'sand');
    // The first storm comes on day 2, in the afternoon; the first shark
    // cruises in after the castaway has had a little time ashore.
    state.nextStormAt = DAY_LENGTH + 58 + random() * 22;
    state.sharkTimer = 20 + random() * 10;
  }

  function nearestResource(x, y, maxDist) {
    let best = null;
    let bestD = maxDist * maxDist;
    for (const r of state.resources) {
      if (r.hits <= 0) continue;
      const d = dist2(x, y, r.x, r.y);
      if (d < bestD) { bestD = d; best = r; }
    }
    return best;
  }

  function nearestFire(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const s of state.structures) {
      if (s.kind !== 'campfire') continue;
      const d = dist2(x, y, s.x, s.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best === null ? null : { s: best, d: Math.sqrt(bestD) };
  }

  function nearestBarrel(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const s of state.structures) {
      if (s.kind !== 'barrel') continue;
      const d = dist2(x, y, s.x, s.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best === null ? null : { s: best, d: Math.sqrt(bestD) };
  }

  function inHut(x, y) {
    for (const s of state.structures) {
      if (s.kind === 'hut' && dist2(x, y, s.x, s.y) < 95 * 95) return true;
    }
    return false;
  }

  function isNight() {
    return (state.time % DAY_LENGTH) >= DAYLIGHT;
  }

  function dayProgress() {
    return (state.time % DAY_LENGTH) / DAY_LENGTH;
  }

  function gather() {
    const p = state.player;
    if (p.gatherTimer > 0) return EVENT_NONE;
    const r = nearestResource(p.x, p.y, PLAYER.gatherRange + 14);
    if (!r) return EVENT_NONE;
    if (r.kind === KIND_POOL && !p.hasSpear) {
      say('Fish dart away — you need a spear to catch them.');
      p.gatherTimer = PLAYER.gatherCooldown;
      return EVENT_NONE;
    }
    p.gatherTimer = PLAYER.gatherCooldown;
    p.swing = 0.22;
    p.swingAngle = Math.atan2(r.y - p.y, r.x - p.x);
    r.hits -= 1;
    const spec = RESOURCE[r.kind];
    if (r.hits <= 0) {
      state.gathered[spec.yieldKind] += spec.yield;
      p.inv[spec.yieldKind] += spec.yield;
      state.score += spec.yieldKind === 'fish' ? 8 : spec.yieldKind === 'coconut' ? 4 : 2;
      if (r.regrow) r.regrow = spec.regrow;
      return EVENT_GATHER;
    }
    return EVENT_GATHER;
  }

  function attack() {
    const p = state.player;
    if (p.attackTimer > 0 || !p.hasSpear) return EVENT_NONE;
    p.attackTimer = PLAYER.attackCooldown;
    p.swing = 0.26;
    let events = EVENT_NONE;
    for (const sh of state.sharks) {
      const d = Math.sqrt(dist2(p.x, p.y, sh.x, sh.y));
      if (d > PLAYER.attackRange + sh.radius) continue;
      const ang = Math.atan2(sh.y - p.y, sh.x - p.x);
      let diff = ang - p.swingAngle;
      while (diff > Math.PI) diff -= 2 * Math.PI;
      while (diff < -Math.PI) diff += 2 * Math.PI;
      if (Math.abs(diff) > PLAYER.attackArc) continue;
      sh.hp -= 1;
      sh.hitTimer = 0.3;
      if (sh.hp <= 0) {
        sh.dead = true;
        state.sharksDown += 1;
        state.score += 25;
        events |= EVENT_SHARK_DOWN;
      }
    }
    // Spearing a tide pool also catches fish.
    const pool = nearestResource(p.x, p.y, PLAYER.attackRange + 20);
    if (pool && pool.kind === KIND_POOL && pool.hits > 0) {
      pool.hits -= 1;
      if (pool.hits <= 0) {
        state.gathered.fish += 2;
        p.inv.fish += 2;
        state.score += 8;
        pool.regrow = RESOURCE.pool.regrow;
        events |= EVENT_GATHER;
      }
    }
    return events;
  }

  function craft(kind) {
    const p = state.player;
    const recipe = CRAFT[kind];
    if (!recipe) return EVENT_NONE;
    for (const [item, need] of Object.entries(recipe)) {
      if (item === 'label' || item === 'key') continue;
      if ((p.inv[item] ?? 0) < need) { say(`Need ${need} ${item} for ${recipe.label}.`); return EVENT_NONE; }
    }
    for (const [item, need] of Object.entries(recipe)) {
      if (item === 'label' || item === 'key') continue;
      p.inv[item] -= need;
    }
    if (kind === 'campfire') {
      state.structures.push({ kind: 'campfire', x: p.x + 46 * p.dir, y: p.y + 30 });
      say('Campfire lit — warmth, light, and sharks keep their distance.');
    } else if (kind === 'hut') {
      state.structures.push({ kind: 'hut', x: p.x + 70 * p.dir, y: p.y + 34 });
      say('Palm hut raised — shelter from the storm.');
    } else if (kind === 'barrel') {
      state.structures.push({ kind: 'barrel', x: p.x + 50 * p.dir, y: p.y + 26, water: 0 });
      say('Rain barrel set — it catches water when the storm comes.');
    } else if (kind === 'spear') {
      p.hasSpear = true;
      say('Fishing spear ready — Space or click to strike.');
    }
    state.crafted += 1;
    state.score += 15;
    return EVENT_CRAFT;
  }

  function eat() {
    const p = state.player;
    if (p.inv.fish > 0) {
      p.inv.fish -= 1;
      p.hunger = Math.min(NEEDS.maxHunger, p.hunger + EAT.fishHunger);
      p.health = Math.min(NEEDS.maxHealth, p.health + EAT.fishHealth);
      say('Ate grilled fish — a proper meal.');
      return EVENT_EAT;
    }
    if (p.inv.coconut <= 0) { say('Nothing to eat — pick coconuts or catch fish.'); return EVENT_NONE; }
    p.inv.coconut -= 1;
    p.hunger = Math.min(NEEDS.maxHunger, p.hunger + EAT.coconutHunger);
    p.thirst = Math.min(NEEDS.maxThirst, p.thirst + EAT.coconutThirst);
    p.health = Math.min(NEEDS.maxHealth, p.health + EAT.coconutHealth);
    say('Cracked a coconut — food and drink in one.');
    return EVENT_EAT;
  }

  function drink() {
    const p = state.player;
    const barrel = nearestBarrel(p.x, p.y);
    if (barrel && barrel.d < EAT.barrelRange && barrel.s.water >= 1) {
      barrel.s.water -= 1;
      p.thirst = Math.min(NEEDS.maxThirst, p.thirst + EAT.drinkThirst);
      say('Drank cool rainwater from the barrel.');
      return EVENT_DRINK;
    }
    if (p.inv.coconut > 0) return eat();
    say('No water — build a rain barrel, or crack a coconut.');
    return EVENT_NONE;
  }

  function spawnShark() {
    // Sharks live in the lagoon: spawn at a random point inside it, never on
    // top of the castaway.
    const angle = random() * Math.PI * 2;
    const rr = 0.25 + random() * 0.6;
    const x = state.lagoon.x + Math.cos(angle) * state.lagoon.rx * rr;
    const y = state.lagoon.y + Math.sin(angle) * state.lagoon.ry * rr;
    state.sharks.push({
      x, y, hp: SHARK.hp, radius: SHARK.radius, attackTimer: 0,
      hitTimer: 0, phase: random() * 6.28, dead: false, depth: 0,
    });
  }

  function step(dt, input, ambient) {
    if (state.over) return EVENT_NONE;
    let events = EVENT_NONE;
    state.tick += 1;
    state.time += dt;
    if (state.messageTimer > 0) state.messageTimer -= dt;

    const dayIndex = Math.floor(state.time / DAY_LENGTH) + 1;
    if (dayIndex !== state.day) {
      state.day = dayIndex;
      state.score += 100;
      events |= EVENT_DAY;
      say(`Day ${state.day} — the tide brings something new.`);
    }

    const night = isNight();
    if (!state.storm && state.time >= state.nextStormAt) {
      state.storm = true;
      state.stormTimer = 26 + random() * 14;
      events |= EVENT_STORM;
      say('A storm rolls in — find shelter, and mind the sharks.');
    } else if (state.storm) {
      state.stormTimer -= dt;
      // Barrels catch rain while the storm lasts.
      for (const s of state.structures) {
        if (s.kind === 'barrel' && s.water < 3) s.water = Math.min(3, s.water + dt / 9);
      }
      if (state.stormTimer <= 0) {
        state.storm = false;
        state.nextStormAt = state.time + DAY_LENGTH * 1.4 + random() * 40;
        events |= EVENT_STORM;
      }
    }

    // Coconuts and tide pools refill over time.
    for (const r of state.resources) {
      if ((r.kind === KIND_COCONUT || r.kind === KIND_POOL) && r.hits <= 0) {
        r.regrow -= dt;
        if (r.regrow <= 0) { r.hits = r.maxHits; r.regrow = 0; }
      }
    }

    const p = state.player;
    if (p.gatherTimer > 0) p.gatherTimer -= dt;
    if (p.attackTimer > 0) p.attackTimer -= dt;
    if (p.swing > 0) p.swing -= dt;
    if (p.hurtTimer > 0) p.hurtTimer -= dt;

    if (!ambient) {
      const inWater = inLagoon(p.x, p.y);
      p.wading = inWater;
      const speed = PLAYER.speed * (inWater ? PLAYER.wadeSpeed : 1);
      const len = Math.hypot(input.dx, input.dy);
      if (len > 0.01) {
        const nx = p.x + (input.dx / len) * speed * dt;
        const ny = p.y + (input.dy / len) * speed * dt;
        p.x = Math.max(24, Math.min(WORLD.width - 24, nx));
        p.y = Math.max(24, Math.min(WORLD.height - 24, ny));
        p.dir = input.dx < -0.1 ? -1 : input.dx > 0.1 ? 1 : p.dir;
        p.moving = true;
      } else {
        p.moving = false;
      }
      if (input.aimX !== undefined && (input.dx !== 0 || input.dy !== 0 || input.attack)) {
        p.swingAngle = Math.atan2(input.aimY - p.y, input.aimX - p.x);
      } else if (len > 0.01) {
        p.swingAngle = Math.atan2(input.dy, input.dx);
      }
      if (input.gather) events |= gather();
      if (input.attack) events |= attack();
      if (input.craft) events |= craft(input.craft);
      if (input.eat) events |= eat();
      if (input.drink) events |= drink();

      // Needs.
      const fire = nearestFire(p.x, p.y);
      const byFire = fire !== null && fire.d < 170;
      const sheltered = inHut(p.x, p.y) || byFire;
      p.hunger -= (night ? NEEDS.hungerNight : NEEDS.hungerDay) * dt;
      p.thirst -= (night ? NEEDS.thirstNight : NEEDS.thirstDay) * dt;
      if (p.hunger <= 0) { p.hunger = 0; p.health -= NEEDS.starveDrain * dt; }
      if (p.thirst <= 0) { p.thirst = 0; p.health -= NEEDS.thirstDrain * dt; }
      if (state.storm && !sheltered) p.health -= NEEDS.stormDrain * dt;
      if (byFire) p.health = Math.min(NEEDS.maxHealth, p.health + NEEDS.fireHeal * dt);
      if (inHut(p.x, p.y)) p.health = Math.min(NEEDS.maxHealth, p.health + NEEDS.hutHeal * dt);
      if (p.health <= 0) {
        p.health = 0;
        state.over = true;
        return events | EVENT_OVER;
      }

      // Sharks: they patrol the lagoon, and hunt anything wading.
      state.sharkTimer -= dt;
      if (state.sharkTimer <= 0 && state.sharks.length < SHARK.maxAtOnce) {
        spawnShark();
        state.sharkTimer = 11 + random() * 8;
      }
      for (const sh of state.sharks) {
        if (sh.dead) continue;
        if (sh.hitTimer > 0) sh.hitTimer -= dt;
        if (sh.attackTimer > 0) sh.attackTimer -= dt;
        const d = Math.sqrt(dist2(p.x, p.y, sh.x, sh.y));
        const fireD = fire === null ? Infinity : Math.sqrt(dist2(sh.x, sh.y, fire.s.x, fire.s.y));
        // Sharks hunt anything wading, anything very close, and — at night —
        // anything within a short range of the shore. By day, on dry land,
        // they stay in the lagoon.
        const hunting = inWater || d < 150 || (night && d < 300);
        let mx = 0;
        let my = 0;
        if (fire !== null && fireD < SHARK.fireKeepOut && !inWater) {
          // Circle the firelight on the sand, unwilling to come closer.
          const away = Math.atan2(sh.y - fire.s.y, sh.x - fire.s.x);
          const tangent = away + Math.PI / 2;
          mx = Math.cos(tangent);
          my = Math.sin(tangent);
        } else if (hunting) {
          mx = (p.x - sh.x) / (d || 1);
          my = (p.y - sh.y) / (d || 1);
        } else {
          // Drift around the lagoon.
          const cx = state.lagoon.x - sh.x;
          const cy = state.lagoon.y - sh.y;
          const cd = Math.hypot(cx, cy) || 1;
          mx = -cy / cd;
          my = cx / cd;
          if (cd > state.lagoon.rx) { mx += cx / cd; my += cy / cd; }
        }
        const ml = Math.hypot(mx, my) || 1;
        const speed = SHARK.speed * (sh.hitTimer > 0 ? 0.4 : 1) * (night ? 1.15 : 1);
        sh.x += (mx / ml) * speed * dt;
        sh.y += (my / ml) * speed * dt;
        sh.depth = inLagoon(sh.x, sh.y) ? 0 : 0.4;
        if (d < sh.radius + PLAYER.radius + 6 && sh.attackTimer <= 0) {
          sh.attackTimer = SHARK.attackCooldown;
          p.health -= SHARK.damage;
          p.hurtTimer = 0.6;
          events |= EVENT_HIT;
          say('A shark bites! Drive it off with the spear — or get to the fire.');
          if (p.health <= 0) {
            p.health = 0;
            state.over = true;
            return events | EVENT_OVER;
          }
        }
      }
      state.sharks = state.sharks.filter((sh) => !sh.dead);
    }

    return events;
  }

  function reset() {
    state.tick = 0;
    state.time = 0;
    state.day = 1;
    state.over = false;
    state.score = 0;
    state.gathered = { wood: 0, stone: 0, coconut: 0, fiber: 0, fish: 0 };
    state.crafted = 0;
    state.sharksDown = 0;
    state.storm = false;
    state.stormTimer = 0;
    state.nextStormAt = 0;
    state.message = '';
    state.messageTimer = 0;
    state.player = {
      x: WORLD.width / 2, y: WORLD.height / 2, dir: 1, moving: false, wading: false,
      health: NEEDS.maxHealth, hunger: NEEDS.maxHunger, thirst: NEEDS.maxThirst,
      gatherTimer: 0, attackTimer: 0, swing: 0, swingAngle: 0, hurtTimer: 0,
      hasSpear: false,
      inv: { wood: 0, stone: 0, coconut: 0, fiber: 0, fish: 0 },
    };
    state.resources = [];
    state.structures = [];
    state.sharks = [];
    state.sharkTimer = 0;
    state.lagoon = { x: 0, y: 0, rx: 0, ry: 0 };
    state.pools = [];
    state.shells = [];
    state.patches = [];
    gen();
  }

  gen();
  return { state, step, reset, isNight, dayProgress, nearestResource, nearestFire, inLagoon, onSand, say };
}
