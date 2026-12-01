// Ember Isle — crafting: the four things a survivor can build, what each
// costs, and where it lands on the island. Crafting spends one resource to
// save another: wood and stone for warmth, safety and, finally, rescue.
import { CONFIG, RECIPES } from './config.js';
import { addFloater, burst } from './world.js';

// canCraft(recipe, player, world): false with the reason why not.
export function canCraft(recipe, player, world) {
  for (const [res, amount] of Object.entries(recipe.cost)) {
    if ((player.inventory[res] || 0) < amount) return { ok: false, reason: `Need ${amount} ${res}` };
  }
  if (recipe.id === 'spear' && player.hasSpear) return { ok: false, reason: 'Spear already crafted' };
  if (recipe.id === 'signal' && world.day < CONFIG.signalFireDay) {
    return { ok: false, reason: `Signal Fire unlocks on Day ${CONFIG.signalFireDay}` };
  }
  if (recipe.id === 'signal' && world.structures.some((s) => s.kind === 'signal')) {
    return { ok: false, reason: 'Signal Fire already built' };
  }
  return { ok: true, reason: '' };
}

// craft(recipe, player, world, sfx): spend the cost, place the build.
export function craft(recipe, player, world, sfx) {
  const check = canCraft(recipe, player, world);
  if (!check.ok) {
    addFloater(world, check.reason, player.x, player.y - 40, '#ff9a9a');
    if (sfx) sfx('deny');
    return false;
  }
  for (const [res, amount] of Object.entries(recipe.cost)) player.inventory[res] -= amount;
  world.stats.crafted += 1;

  if (recipe.id === 'spear') {
    player.hasSpear = true;
    addFloater(world, 'Spear crafted! Click / Space to attack', player.x, player.y - 40, '#ffe9a8');
  } else {
    // Structures land just in front of the survivor, clear of the volcano.
    const a = player.facing;
    const x = player.x + Math.cos(a) * 64;
    const y = player.y + Math.sin(a) * 64;
    world.structures.push({ kind: recipe.id, x, y, lit: true, builtDay: world.day });
    burst(world, x, y - 10, '#ffb347', 16, 90);
    if (recipe.id === 'signal') {
      player.won = true;
      addFloater(world, 'SIGNAL FIRE LIT — the boat sees you!', x, y - 60, '#ffe9a8');
    } else {
      addFloater(world, `${recipe.name} built!`, x, y - 50, '#ffe9a8');
    }
  }
  if (sfx) sfx(recipe.id === 'signal' ? 'win' : 'craft');
  return true;
}

// recipeByKey(key): the recipe bound to keyboard key "1".."4".
export function recipeByKey(key) {
  return RECIPES.find((r) => r.key === key) || null;
}

// costText(recipe): "5 wood + 3 stone" for the crafting panel.
export function costText(recipe) {
  return Object.entries(recipe.cost).map(([res, n]) => `${n} ${res}`).join(' + ');
}
