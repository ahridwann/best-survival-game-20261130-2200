// Ember Isle — tuning and content constants. One place for every number the
// designers tune: world size, clock, needs, gathering, crafting and wolves.
export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 720,
  worldWidth: 2400,
  worldHeight: 1600,
  // A day is 80 seconds: 50 of daylight, 30 of night. Three days to win.
  dayLengthSeconds: 80,
  dayFraction: 0.625,
  totalDaysToWin: 3,
  signalFireDay: 3,

  playerRadius: 16,
  playerWalkSpeed: 170,
  playerSprintSpeed: 265,
  playerSprintStaminaPerSecond: 22,
  staminaRegenPerSecond: 16,

  // Needs: hunger drains steadily; eat to refill. Health drains only when
  // starving or freezing, and regrows near warmth and shelter.
  hungerDrainPerSecond: 0.85,
  starveHealthPerSecond: 3,
  freezeHealthPerSecond: 4,
  healNearFirePerSecond: 2.5,
  healInShelterPerSecond: 3.5,
  warmthDrainNightPerSecond: 6,
  warmthDrainStormPerSecond: 9,
  warmthRegenNearFirePerSecond: 25,
  warmthRegenShelterPerSecond: 18,
  campfireWarmRadius: 200,
  shelterWarmRadius: 120,

  gatherRadius: 78,
  treeHits: 3,
  treeWoodPerHit: 1,
  rockHits: 3,
  rockStonePerHit: 1,
  bushBerries: 2,
  bushRegrowSeconds: 45,

  berryHunger: 26,
  meatHunger: 55,
  meatHeal: 6,

  wolfHealth: 3,
  wolfSpeed: 132,
  wolfDamage: 9,
  wolfAttackCooldownSeconds: 1.1,
  wolfAttackRange: 46,
  wolfSpawnPerNight: 2,

  spearDamage: 1,
  fistDamage: 1,
  attackRange: 92,
  attackArcRadians: 1.15,
  attackCooldownSeconds: 0.38,
  attackStamina: 6,

  stormChancePerDay: 0.55,
  stormMinSeconds: 18,
  stormMaxSeconds: 30,
};

// Crafting recipes: id, key, name, cost, and what it needs to be allowed.
export const RECIPES = [
  { id: 'campfire', key: '1', name: 'Campfire', cost: { wood: 5, stone: 3 }, needs: 'Warmth + light at night. Wolves keep their distance.' },
  { id: 'shelter', key: '2', name: 'Shelter', cost: { wood: 8, stone: 4 }, needs: 'Warmth + slow healing. Sleep here through the night.' },
  { id: 'spear', key: '3', name: 'Spear', cost: { wood: 3, stone: 2 }, needs: 'Fight wolves. Each kill drops meat.' },
  { id: 'signal', key: '4', name: 'Signal Fire', cost: { wood: 12, stone: 6 }, needs: 'Day 3 only. Light it and the rescue boat comes.' },
];

export const RESOURCE_NAMES = {
  wood: 'Wood',
  stone: 'Stone',
  berries: 'Berries',
  meat: 'Meat',
};

export const RESOURCE_COLORS = {
  wood: '#b5772f',
  stone: '#9aa3ad',
  berries: '#e5484d',
  meat: '#d97b6c',
};
