// Ember Isle — staged screenshots. ?shot=day|night|storm|win (with ?seed=)
// sets up one deterministic scene, steps it a fixed number of frames, and
// raises window.__shotReady when the frame is ready to capture. Every shot
// is a real render of the game's own code — nothing is drawn by hand here,
// the state is only arranged, then the game runs and draws itself.
import { CONFIG } from './config.js';
import { makeWolf } from './wolves.js';

const SHOT_STEPS = 150; // 2.5 s of fixed steps, so flames, smoke and wolves settle.

// stageShot(state, name, random): arrange one scene, then step it.
export function stageShot(state, name, random) {
  const { world, player } = state;
  state.screen = 'play';
  player.x = world.spawn.x;
  player.y = world.spawn.y - 260;
  player.facing = -Math.PI / 2;

  if (name === 'day') {
    // Midday, Day 1: campfire + shelter built, stocked inventory, chopping a tree.
    world.day = 1;
    world.timeOfDay = 0.28;
    player.inventory = { wood: 6, stone: 4, berries: 3, meat: 0 };
    buildNear(state, 'campfire', -120, 40);
    buildNear(state, 'shelter', 150, -30);
    const tree = nearestTree(state);
    if (tree) {
      player.x = tree.x;
      player.y = tree.y + 74;
      player.facing = -Math.PI / 2;
    }
  } else if (name === 'night') {
    // Night, Day 2: campfire glowing, spear in hand, three wolves closing in.
    world.day = 2;
    world.timeOfDay = 0.78;
    player.inventory = { wood: 4, stone: 2, berries: 1, meat: 1 };
    player.hasSpear = true;
    player.health = 82;
    player.hunger = 64;
    player.warmth = 71;
    buildNear(state, 'campfire', -90, 60);
    buildNear(state, 'shelter', 170, -40);
    state.wolves.length = 0;
    const angles = [-0.6, 0.4, 2.4];
    angles.forEach((a, i) => {
      const d = 300 + i * 60;
      const w = makeWolf(player.x + Math.cos(a) * d, player.y + Math.sin(a) * d);
      w.state = 'stalk';
      state.wolves.push(w);
    });
    player.facing = -0.5;
  } else if (name === 'storm') {
    // Day 2 storm: rain, dark sky, gathering stone by the shelter.
    world.day = 2;
    world.timeOfDay = 0.42;
    world.storm = { endsAt: 0.9, intensity: 0.9 };
    player.inventory = { wood: 9, stone: 3, berries: 2, meat: 0 };
    player.health = 91;
    player.hunger = 58;
    player.warmth = 63;
    buildNear(state, 'campfire', -140, 30);
    buildNear(state, 'shelter', 130, 50);
    const rock = nearestRock(state);
    if (rock) {
      player.x = rock.x;
      player.y = rock.y + 70;
      player.facing = -Math.PI / 2;
    }
  } else if (name === 'win') {
    // Day 3: the signal fire is lit, smoke rising, rescue on its way.
    world.day = 3;
    world.timeOfDay = 0.3;
    player.inventory = { wood: 2, stone: 1, berries: 2, meat: 1 };
    player.hasSpear = true;
    player.health = 88;
    player.hunger = 74;
    player.warmth = 100;
    buildNear(state, 'campfire', -160, 60);
    buildNear(state, 'shelter', 180, -20);
    buildNear(state, 'signal', 0, -140);
    world.stats = { gathered: 41, crafted: 4, wolvesBeaten: 3, eaten: 5 };
    player.won = true;
    state.screen = 'win';
    player.x = world.spawn.x;
    player.y = world.spawn.y - 260;
    player.facing = -Math.PI / 2;
  } else {
    // Unknown shot: plain Day 1 morning.
    world.day = 1;
    world.timeOfDay = 0.15;
  }

  // Step the world so fire, smoke and wolves settle into a lived-in frame.
  for (let i = 0; i < SHOT_STEPS; i++) {
    state.step(1 / 60, { shot: true });
  }
  state.screen = name === 'win' ? 'win' : 'play';
  window.__shotReady = true;
}

function buildNear(state, kind, dx, dy) {
  const { world, player } = state;
  if (kind === 'signal') {
    world.structures.push({ kind, x: player.x + dx, y: player.y + dy, lit: true, builtDay: world.day });
    return;
  }
  world.structures.push({ kind, x: player.x + dx, y: player.y + dy, lit: true, builtDay: world.day });
}

function nearestTree(state) {
  let best = null;
  let bestD = Infinity;
  for (const n of state.world.nodes) {
    if (n.kind !== 'tree') continue;
    const d = Math.hypot(n.x - state.player.x, n.y - state.player.y);
    if (d < bestD && d > 200) {
      best = n;
      bestD = d;
    }
  }
  return best;
}

function nearestRock(state) {
  let best = null;
  let bestD = Infinity;
  for (const n of state.world.nodes) {
    if (n.kind !== 'rock') continue;
    const d = Math.hypot(n.x - state.player.x, n.y - state.player.y);
    if (d < bestD && d > 200) {
      best = n;
      bestD = d;
    }
  }
  return best;
}

// shotName(): the ?shot= value, or null for normal play.
export function shotName() {
  const q = new URLSearchParams(window.location.search);
  return q.get('shot');
}

export function shotSeed() {
  const q = new URLSearchParams(window.location.search);
  const s = Number.parseInt(q.get('seed') || '1', 10);
  return Number.isFinite(s) ? s : 1;
}

export { CONFIG };
