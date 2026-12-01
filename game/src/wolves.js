// Ember Isle — the wolves. They sleep by day and hunt by night: spawn at
// the island's edge after dusk, stalk the survivor, circle when a campfire
// is near, and bite when they get close. A spear (or brave fists) ends them.
// A wolf that bites sets w.bite = true; main.js applies the damage.
import { CONFIG } from './config.js';
import { angleTo, clamp, distance } from './random.js';
import { isNight } from './world.js';

export function makeWolf(x, y) {
  return {
    x, y,
    health: CONFIG.wolfHealth,
    state: 'stalk', // stalk | circle | attack
    attackTimer: 0,
    flash: 0,
    bite: false,
    seed: Math.random() * Math.PI * 2,
    circleDir: Math.random() < 0.5 ? 1 : -1,
  };
}

// spawnWolves(wolves, world, player, random): dusk spawns for this night.
export function spawnWolves(wolves, world, player, random) {
  const count = Math.min(CONFIG.wolfSpawnPerNight + world.day - 1, 6);
  for (let i = 0; i < count; i++) {
    const angle = random.range(0, Math.PI * 2);
    const dist = random.range(420, 560);
    const x = clamp(player.x + Math.cos(angle) * dist, 120, CONFIG.worldWidth - 120);
    const y = clamp(player.y + Math.sin(angle) * dist, 120, CONFIG.worldHeight - 120);
    wolves.push(makeWolf(x, y));
  }
  return count;
}

// updateWolves(wolves, world, player, dt, now): chase, circle, bite, flee at dawn.
// `now` is the game's own clock (seconds), so staged shots stay deterministic.
export function updateWolves(wolves, world, player, dt, now) {
  const night = isNight(world);
  for (let i = wolves.length - 1; i >= 0; i--) {
    const w = wolves[i];
    w.flash = Math.max(0, w.flash - dt);
    w.attackTimer = Math.max(0, w.attackTimer - dt);
    if (w.health <= 0) {
      wolves.splice(i, 1);
      continue;
    }
    // Dawn sends the pack home; a wolf that runs far enough is gone.
    if (!night) {
      const a = angleTo(player.x, player.y, w.x, w.y);
      w.x += Math.cos(a) * CONFIG.wolfSpeed * 1.1 * dt;
      w.y += Math.sin(a) * CONFIG.wolfSpeed * 1.1 * dt;
      if (distance(w.x, w.y, player.x, player.y) > 700) wolves.splice(i, 1);
      continue;
    }
    const d = distance(w.x, w.y, player.x, player.y);
    const nearFire = world.structures.some(
      (s) => (s.kind === 'campfire' || s.kind === 'signal') && distance(w.x, w.y, s.x, s.y) < 170,
    );
    if (nearFire && d > 150) {
      // Wolves circle a campfire instead of charging straight through it.
      const a = angleTo(player.x, player.y, w.x, w.y) + (Math.PI / 2) * w.circleDir;
      w.x += Math.cos(a) * CONFIG.wolfSpeed * 0.55 * dt;
      w.y += Math.sin(a) * CONFIG.wolfSpeed * 0.55 * dt;
      w.state = 'circle';
    } else if (d > CONFIG.wolfAttackRange) {
      const a = angleTo(w.x, w.y, player.x, player.y);
      const wobble = Math.sin(now * 1.4 + w.seed) * 0.25;
      w.x += Math.cos(a + wobble) * CONFIG.wolfSpeed * dt;
      w.y += Math.sin(a + wobble) * CONFIG.wolfSpeed * dt;
      w.state = 'stalk';
    } else {
      w.state = 'attack';
      if (w.attackTimer <= 0 && !player.dead && !player.won) {
        w.attackTimer = CONFIG.wolfAttackCooldownSeconds;
        w.bite = true;
      }
    }
    w.x = clamp(w.x, 100, CONFIG.worldWidth - 100);
    w.y = clamp(w.y, 100, CONFIG.worldHeight - 100);
  }
}
