// Ember Isle — the survivor: movement, needs (health / hunger / stamina /
// warmth), gathering, eating and attacking. State lives in one object so the
// loop, the renderer and the screenshots all read the same truth.
import { CONFIG } from './config.js';
import { clamp, distance } from './random.js';
import { addFloater, burst, damageNode, isNight, nearestNode, nearestWarmth } from './world.js';

export function makePlayer(world) {
  return {
    x: world.spawn.x,
    y: world.spawn.y,
    vx: 0,
    vy: 0,
    facing: -Math.PI / 2,
    moving: false,
    sprinting: false,
    health: 100,
    hunger: 100,
    stamina: 100,
    warmth: 100,
    inventory: { wood: 0, stone: 0, berries: 2, meat: 0 },
    hasSpear: false,
    attackCooldown: 0,
    attackAnim: 0,
    attackStarted: false,
    hurtFlash: 0,
    gatherCooldown: 0,
    gatherTarget: null,
    eating: 0,
    dead: false,
    won: false,
  };
}

// updatePlayer(player, world, input, dt, sfx): one fixed step.
export function updatePlayer(player, world, input, dt, sfx) {
  if (player.dead || player.won) return;
  const night = isNight(world);
  const storm = world.storm;

  // --- movement ---
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(mx, my);
  if (len > 0) {
    mx /= len;
    my /= len;
    player.facing = Math.atan2(my, mx);
    player.moving = true;
  } else {
    player.moving = false;
  }
  const wantSprint = input.sprint && player.stamina > 1 && player.moving;
  player.sprinting = wantSprint;
  const speed = wantSprint ? CONFIG.playerSprintSpeed : CONFIG.playerWalkSpeed;
  player.x += mx * speed * dt;
  player.y += my * speed * dt;
  const clamped = { x: player.x, y: player.y };
  player.x = clamp(clamped.x, 100, 2300);
  player.y = clamp(clamped.y, 100, 1500);
  if (wantSprint) player.stamina = Math.max(0, player.stamina - CONFIG.playerSprintStaminaPerSecond * dt);
  else player.stamina = Math.min(100, player.stamina + CONFIG.staminaRegenPerSecond * dt);

  // --- needs ---
  player.hunger = Math.max(0, player.hunger - CONFIG.hungerDrainPerSecond * dt);
  const warmD = nearestWarmth(world, player.x, player.y);
  const nearFire = warmD < CONFIG.campfireWarmRadius;
  const inShelter = world.structures.some(
    (s) => s.kind === 'shelter' && distance(player.x, player.y, s.x, s.y) < CONFIG.shelterWarmRadius,
  );
  if (night && !nearFire && !inShelter) {
    const drain = CONFIG.warmthDrainNightPerSecond * (storm ? 1.6 : 1);
    player.warmth = Math.max(0, player.warmth - drain * dt);
  } else if (nearFire) {
    player.warmth = Math.min(100, player.warmth + CONFIG.warmthRegenNearFirePerSecond * dt);
  } else if (inShelter) {
    player.warmth = Math.min(100, player.warmth + CONFIG.warmthRegenShelterPerSecond * dt);
  } else if (!night) {
    player.warmth = Math.min(100, player.warmth + 8 * dt);
  }
  if (storm && !nearFire && !inShelter) {
    player.warmth = Math.max(0, player.warmth - CONFIG.warmthDrainStormPerSecond * dt * 0.4);
  }

  if (player.hunger <= 0) player.health -= CONFIG.starveHealthPerSecond * dt;
  if (player.warmth <= 0) player.health -= CONFIG.freezeHealthPerSecond * dt;
  if (player.hunger > 40 && player.warmth > 40) {
    const heal = (nearFire ? CONFIG.healNearFirePerSecond : 0) + (inShelter ? CONFIG.healInShelterPerSecond : 0);
    player.health = Math.min(100, player.health + heal * dt);
  }
  if (player.health <= 0) {
    player.health = 0;
    player.dead = true;
    return;
  }

  // --- timers ---
  player.attackCooldown = Math.max(0, player.attackCooldown - dt);
  player.attackAnim = Math.max(0, player.attackAnim - dt);
  player.hurtFlash = Math.max(0, player.hurtFlash - dt);
  player.gatherCooldown = Math.max(0, player.gatherCooldown - dt);
  player.eating = Math.max(0, player.eating - dt);

  // --- gather: E near a tree, rock or berry bush ---
  const target = nearestNode(world, player.x, player.y, CONFIG.gatherRadius);
  player.gatherTarget = target;
  if (input.gatherPressed && target && player.gatherCooldown <= 0) {
    player.gatherCooldown = 0.45;
    const got = damageNode(world, target);
    player.inventory[got.resource] += got.amount;
    burst(world, target.x, target.y - 10, got.resource === 'wood' ? '#c98f3f' : got.resource === 'stone' ? '#b9c0c8' : '#e5484d', 8, 70);
    addFloater(world, `+${got.amount} ${got.resource === 'wood' ? 'Wood' : got.resource === 'stone' ? 'Stone' : 'Berries'}`, target.x, target.y - 34, '#ffe9a8');
    if (sfx) sfx('gather');
  }

  // --- eat: Q eats berries first, then meat ---
  if (input.eatPressed) eatFood(player, world, sfx);

  // --- attack: click / Space swings the spear (or fists) ---
  if (input.attackPressed && player.attackCooldown <= 0) {
    player.attackCooldown = CONFIG.attackCooldownSeconds;
    player.attackAnim = 0.28;
    player.attackStarted = true; // main.js resolves the hit against wolves.
    player.stamina = Math.max(0, player.stamina - CONFIG.attackStamina);
    if (sfx) sfx(player.hasSpear ? 'swing' : 'punch');
  }
}

// eatFood(player, world, sfx): one berry (+26 hunger) or one meat (+55, +6 hp).
export function eatFood(player, world, sfx) {
  if (player.inventory.berries > 0) {
    player.inventory.berries -= 1;
    player.hunger = Math.min(100, player.hunger + CONFIG.berryHunger);
    player.eating = 0.4;
    world.stats.eaten += 1;
    addFloater(world, `+${CONFIG.berryHunger} hunger`, player.x, player.y - 34, '#ffb3a0');
    if (sfx) sfx('eat');
    return true;
  }
  if (player.inventory.meat > 0) {
    player.inventory.meat -= 1;
    player.hunger = Math.min(100, player.hunger + CONFIG.meatHunger);
    player.health = Math.min(100, player.health + CONFIG.meatHeal);
    player.eating = 0.4;
    world.stats.eaten += 1;
    addFloater(world, `+${CONFIG.meatHunger} hunger  +${CONFIG.meatHeal} health`, player.x, player.y - 34, '#ffb3a0');
    if (sfx) sfx('eat');
    return true;
  }
  addFloater(world, 'No food — gather berries (E)', player.x, player.y - 34, '#ff9a9a');
  return false;
}

// hurtPlayer(player, amount, fromX, fromY): a wolf bite or a fall.
export function hurtPlayer(player, amount, fromX, fromY) {
  if (player.dead || player.won) return;
  player.health = Math.max(0, player.health - amount);
  player.hurtFlash = 0.35;
  const a = Math.atan2(player.y - fromY, player.x - fromX);
  player.x = clamp(player.x + Math.cos(a) * 18, 100, 2300);
  player.y = clamp(player.y + Math.sin(a) * 18, 100, 1500);
  if (player.health <= 0) player.dead = true;
}

// attackHit(player, wolves, world, sfx): resolve a swing against wolves.
export function attackHit(player, wolves, world, sfx) {
  const range = CONFIG.attackRange;
  const arc = CONFIG.attackArcRadians;
  let hitAny = false;
  for (const wolf of wolves) {
    if (wolf.health <= 0) continue;
    const d = distance(player.x, player.y, wolf.x, wolf.y);
    if (d > range + 20) continue;
    const a = Math.atan2(wolf.y - player.y, wolf.x - player.x);
    let diff = Math.abs(a - player.facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > arc) continue;
    wolf.health -= player.hasSpear ? CONFIG.spearDamage : CONFIG.fistDamage;
    wolf.flash = 0.25;
    wolf.x += Math.cos(a) * 26;
    wolf.y += Math.sin(a) * 26;
    burst(world, wolf.x, wolf.y, '#c94f4f', 10, 90);
    hitAny = true;
    if (wolf.health <= 0) {
      world.stats.wolvesBeaten += 1;
      world.pickups.push({ kind: 'meat', x: wolf.x, y: wolf.y, bob: 0 });
      addFloater(world, 'Wolf beaten! +1 Meat', wolf.x, wolf.y - 30, '#ffd27d');
      if (sfx) sfx('wolfDown');
    }
  }
  if (hitAny && sfx) sfx('hit');
  return hitAny;
}

// collectPickups(player, world, sfx): meat dropped by beaten wolves.
export function collectPickups(player, world, sfx) {
  for (let i = world.pickups.length - 1; i >= 0; i--) {
    const p = world.pickups[i];
    if (distance(player.x, player.y, p.x, p.y) < 44) {
      player.inventory.meat += 1;
      addFloater(world, '+1 Meat', p.x, p.y - 30, '#ffd27d');
      world.pickups.splice(i, 1);
      if (sfx) sfx('pickup');
    }
  }
}
