// Ember Isle — the island itself: terrain, resource nodes, built structures,
// pickups, weather and the day/night clock. Pure state + generation; drawing
// lives in render.js.
import { CONFIG } from './config.js';
import { clamp, distance } from './random.js';

// makeWorld(random) builds one island. `random` is the seeded generator, so
// the same seed always grows the same island.
export function makeWorld(random) {
  const nodes = [];
  const volcano = { x: CONFIG.worldWidth / 2, y: 300, radius: 190 };
  const spawn = { x: CONFIG.worldWidth / 2, y: CONFIG.worldHeight - 260 };

  // Keep nodes out of the spawn clearing and off the volcano's slopes.
  const clearOf = (x, y) => {
    if (distance(x, y, spawn.x, spawn.y) < 150) return false;
    if (distance(x, y, volcano.x, volcano.y) < volcano.radius + 40) return false;
    if (x < 130 || y < 130 || x > CONFIG.worldWidth - 130 || y > CONFIG.worldHeight - 130) return false;
    return true;
  };

  let guard = 0;
  const scatter = (kind, count, minGap) => {
    let placed = 0;
    while (placed < count && guard++ < 4000) {
      const x = random.range(160, CONFIG.worldWidth - 160);
      const y = random.range(160, CONFIG.worldHeight - 160);
      if (!clearOf(x, y)) continue;
      if (nodes.some((n) => distance(n.x, n.y, x, y) < minGap)) continue;
      if (kind === 'tree') nodes.push({ kind, x, y, hits: CONFIG.treeHits, maxHits: CONFIG.treeHits, sway: random.range(0, Math.PI * 2) });
      else if (kind === 'rock') nodes.push({ kind, x, y, hits: CONFIG.rockHits, maxHits: CONFIG.rockHits, size: random.range(16, 26) });
      else nodes.push({ kind, x, y, berries: CONFIG.bushBerries, regrow: 0, sway: random.range(0, Math.PI * 2) });
      placed++;
    }
  };
  scatter('tree', 96, 74);
  scatter('rock', 42, 90);
  scatter('bush', 26, 110);

  return {
    nodes,
    volcano,
    spawn,
    structures: [], // { kind: 'campfire'|'shelter'|'signal', x, y, lit, builtDay }
    pickups: [], // { kind: 'meat', x, y, bob }
    particles: [], // { kind, x, y, vx, vy, life, maxLife, size, color }
    floaters: [], // { text, x, y, life, color }
    day: 1,
    timeOfDay: 0.06, // 0 = dawn, dayFraction = dusk, 1 = next dawn
    storm: null, // { endsAt, intensity } in day-time units
    stormRolledToday: false,
    rainDrops: [],
    lightning: 0,
    stats: { gathered: 0, crafted: 0, wolvesBeaten: 0, eaten: 0 },
  };
}

// isNight(world): true once the sun is down for this day.
export function isNight(world) {
  return world.timeOfDay >= CONFIG.dayFraction;
}

// daylight(world): 0 at midnight, 1 at noon — drives the sky and the dark.
export function daylight(world) {
  const t = world.timeOfDay;
  if (t < CONFIG.dayFraction) return 1 - Math.abs(t / CONFIG.dayFraction - 0.5) * 0.55;
  const n = (t - CONFIG.dayFraction) / (1 - CONFIG.dayFraction);
  return 0.12 + 0.1 * Math.sin(n * Math.PI);
}

// nearestNode(world, x, y, radius, kinds): the closest gatherable node.
export function nearestNode(world, x, y, radius, kinds) {
  let best = null;
  let bestD = radius;
  for (const n of world.nodes) {
    if (kinds && !kinds.includes(n.kind)) continue;
    if (n.kind === 'bush' && n.berries <= 0) continue;
    const d = distance(n.x, n.y, x, y);
    if (d < bestD) {
      best = n;
      bestD = d;
    }
  }
  return best;
}

// nodeYield(node): what one gather action takes from a node.
export function nodeYield(node) {
  if (node.kind === 'tree') return { resource: 'wood', amount: CONFIG.treeWoodPerHit };
  if (node.kind === 'rock') return { resource: 'stone', amount: CONFIG.rockStonePerHit };
  return { resource: 'berries', amount: 1 };
}

// damageNode(world, node): apply one gather hit; returns what was taken.
export function damageNode(world, node) {
  const got = nodeYield(node);
  if (node.kind === 'bush') {
    node.berries -= 1;
    if (node.berries <= 0) node.regrow = CONFIG.bushRegrowSeconds;
  } else {
    node.hits -= 1;
    if (node.hits <= 0) {
      const i = world.nodes.indexOf(node);
      if (i !== -1) world.nodes.splice(i, 1);
    }
  }
  world.stats.gathered += got.amount;
  return got;
}

// addFloater(world, text, x, y, color): a rising label ("+1 Wood").
export function addFloater(world, text, x, y, color) {
  world.floaters.push({ text, x, y, life: 1.4, maxLife: 1.4, color: color || '#fff' });
}

// burst(world, x, y, color, count, speed): a puff of particles.
export function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = (speed || 60) * (0.4 + Math.random() * 0.8);
    world.particles.push({
      kind: 'puff', x, y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20,
      life: 0.5 + Math.random() * 0.4, maxLife: 0.9, size: 2 + Math.random() * 3, color,
    });
  }
}

// nearestWarmth(world, x, y): distance to the closest lit campfire/shelter.
export function nearestWarmth(world, x, y) {
  let best = Infinity;
  for (const s of world.structures) {
    if (s.kind === 'campfire' || s.kind === 'signal') {
      best = Math.min(best, distance(x, y, s.x, s.y));
    } else if (s.kind === 'shelter') {
      best = Math.min(best, distance(x, y, s.x, s.y) - 40);
    }
  }
  return best;
}

// updateWorld(world, dt, random): clock, storms, regrowth, particles.
export function updateWorld(world, dt, random) {
  world.timeOfDay += dt / CONFIG.dayLengthSeconds;
  if (world.timeOfDay >= 1) {
    world.timeOfDay -= 1;
    world.day += 1;
    world.stormRolledToday = false;
  }

  // Storms: rolled once per day, only from day 2 on, never at night's start.
  if (!world.stormRolledToday && world.day >= 2 && world.timeOfDay > 0.08 && world.timeOfDay < 0.5) {
    world.stormRolledToday = true;
    if (random.chance(CONFIG.stormChancePerDay)) {
      world.storm = {
        endsAt: world.timeOfDay + random.range(CONFIG.stormMinSeconds, CONFIG.stormMaxSeconds) / CONFIG.dayLengthSeconds,
        intensity: random.range(0.6, 1),
      };
    }
  }
  if (world.storm && world.timeOfDay >= world.storm.endsAt) world.storm = null;
  if (world.storm && random.chance(0.012 * world.storm.intensity)) world.lightning = 0.14;
  if (world.lightning > 0) world.lightning = Math.max(0, world.lightning - dt);

  for (const n of world.nodes) {
    if (n.kind === 'bush' && n.berries <= 0) {
      n.regrow -= dt;
      if (n.regrow <= 0) n.berries = CONFIG.bushBerries;
    }
  }
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 30 * dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const f of world.floaters) {
    f.life -= dt;
    f.y -= 34 * dt;
  }
  world.floaters = world.floaters.filter((f) => f.life > 0);

  // Campfire embers and signal smoke rise while they burn.
  for (const s of world.structures) {
    if (s.kind === 'campfire' || s.kind === 'signal') {
      if (Math.random() < dt * 14) {
        world.particles.push({
          kind: s.kind === 'signal' ? 'smoke' : 'ember',
          x: s.x + (Math.random() - 0.5) * 14, y: s.y - 14,
          vx: (Math.random() - 0.5) * 12, vy: -46 - Math.random() * 30,
          life: 0.9 + Math.random() * 0.7, maxLife: 1.6,
          size: s.kind === 'signal' ? 5 + Math.random() * 5 : 2 + Math.random() * 2,
          color: s.kind === 'signal' ? '#cfd4d8' : '#ffb347',
        });
      }
    }
  }
}

// objectiveText(world, player): the one-line goal the HUD shows.
export function objectiveText(world, player) {
  if (world.day >= CONFIG.signalFireDay) return 'DAY 3 — Build the SIGNAL FIRE (key 4) and escape!';
  const missing = [];
  if (player.inventory.wood < 5) missing.push('wood');
  if (player.inventory.stone < 3) missing.push('stone');
  if (!player.hasSpear) return `Gather ${missing.length ? missing.join(' + ') : 'wood & stone'} — craft a CAMPFIRE (1) before night`;
  if (!world.structures.some((s) => s.kind === 'shelter')) return 'Build a SHELTER (2) — then stock up for the Signal Fire';
  return `Stock up: Signal Fire needs 12 wood + 6 stone on Day ${CONFIG.signalFireDay}`;
}

export function clampToWorld(x, y, radius) {
  return {
    x: clamp(x, 90 + radius, CONFIG.worldWidth - 90 - radius),
    y: clamp(y, 90 + radius, CONFIG.worldHeight - 90 - radius),
  };
}
