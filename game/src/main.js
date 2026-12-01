// Ember Isle — the loop and the glue. Owns the game state, the fixed-step
// update, the camera, screen changes (title / play / pause / win / lose),
// dusk and dawn events, and the ?shot= staging hook. Everything else is a
// module with one job; this file only wires them together.
import { CONFIG } from './config.js';
import { makeRandom } from './random.js';
import { isNight, makeWorld, updateWorld } from './world.js';
import { attackHit, collectPickups, hurtPlayer, makePlayer, updatePlayer } from './player.js';
import { spawnWolves, updateWolves } from './wolves.js';
import { craft, recipeByKey } from './crafting.js';
import { ensureAudio, playSound, startFireCrackle, stopFireCrackle, toggleMute } from './audio.js';
import { bindInput, consumeEdges, makeInput } from './input.js';
import { render } from './render.js';
import { shotName, shotSeed, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function resizeCanvas() {
  canvas.width = CONFIG.canvasWidth;
  canvas.height = CONFIG.canvasHeight;
}
resizeCanvas();

const seed = shotSeed();
const random = makeRandom(seed);
const world = makeWorld(random);
const player = makePlayer(world);
const input = makeInput();
let wolves = [];
let screen = 'title'; // title | play | pause | win | lose
let now = 0;
let wasNight = false;
let wolvesSpawnedTonight = false;
let lastAnnounce = '';

const state = {
  world,
  player,
  wolves,
  cam: { x: 0, y: 0 },
  now,
  screen,
  // step(dt, opts): one fixed update, shared by the live loop and by shots.
  step(dt, opts) {
    now += dt;
    state.now = now;
    if (screen === 'play') {
      updateWorld(world, dt, random);
      updatePlayer(player, world, input, dt, playSound);
      updateWolves(wolves, world, player, dt, now);
      // Wolf bites land here, once per bite flag.
      for (const w of wolves) {
        if (w.bite) {
          w.bite = false;
          hurtPlayer(player, CONFIG.wolfDamage, w.x, w.y);
          playSound('bite');
        }
      }
      // A swing resolves the moment it starts (flag set by updatePlayer).
      if (player.attackStarted && !player.dead && !player.won) {
        player.attackStarted = false;
        attackHit(player, wolves, world, playSound);
      }
      collectPickups(player, world, playSound);
      // Crafting keys.
      if (input.craftKey) {
        const recipe = recipeByKey(input.craftKey);
        if (recipe) craft(recipe, player, world, playSound);
      }
      // Dusk: the pack arrives, and the night is announced.
      const night = isNight(world);
      if (night && !wasNight) {
        const n = spawnWolves(wolves, world, player, random);
        wolvesSpawnedTonight = true;
        playSound('howl');
        playSound('dusk');
        announce(`Night ${world.day} falls — ${n} wolves are hunting. Stay near your fire.`);
      }
      if (!night && wasNight) {
        wolvesSpawnedTonight = false;
        playSound('dawn');
        announce(`Dawn of Day ${world.day}. The wolves are gone — gather and build.`);
      }
      wasNight = night;
      // Storm thunder.
      if (world.storm && world.lightning > 0.1 && !state.thunderPlayed) {
        state.thunderPlayed = true;
        playSound('thunder');
      }
      if (!world.storm || world.lightning <= 0) state.thunderPlayed = false;
      // Fire crackle near a campfire.
      const nearFire = world.structures.some(
        (s) => (s.kind === 'campfire' || s.kind === 'signal') && Math.hypot(s.x - player.x, s.y - player.y) < 260,
      );
      if (nearFire) startFireCrackle();
      else stopFireCrackle();
      // End states.
      if (player.dead && screen === 'play') {
        screen = 'lose';
        state.screen = 'lose';
        stopFireCrackle();
        playSound('lose');
        announce('You did not survive. Press R to try again.');
      }
      if (player.won && screen === 'play') {
        screen = 'win';
        state.screen = 'win';
        stopFireCrackle();
        playSound('win');
        announce('Rescued! Your signal fire brought the boat.');
      }
      void wolvesSpawnedTonight;
      void opts;
    }
    // Camera follows the survivor, clamped to the island.
    const tx = player.x - CONFIG.canvasWidth / 2;
    const ty = player.y - CONFIG.canvasHeight / 2;
    state.cam.x += (Math.max(0, Math.min(tx, CONFIG.worldWidth - CONFIG.canvasWidth)) - state.cam.x) * 0.12;
    state.cam.y += (Math.max(0, Math.min(ty, CONFIG.worldHeight - CONFIG.canvasHeight)) - state.cam.y) * 0.12;
  },
};

function announce(text) {
  if (text === lastAnnounce) return;
  lastAnnounce = text;
  if (statusEl) statusEl.textContent = text;
}

function restart() {
  const fresh = makeWorld(makeRandom(seed));
  Object.assign(world, fresh);
  const p = makePlayer(world);
  Object.assign(player, p);
  wolves = [];
  state.wolves = wolves;
  screen = 'play';
  state.screen = 'play';
  now = 0;
  state.now = 0;
  wasNight = false;
  announce('Day 1. Gather wood and stone — craft a campfire before night.');
}

bindInput(input, canvas, () => {
  ensureAudio();
});

// Live loop: fixed 1/60 steps, render every animation frame.
let last = performance.now();
let acc = 0;
function frame(t) {
  const dt = Math.min(0.1, (t - last) / 1000);
  last = t;
  // Global keys work on every screen.
  if (input.mutePressed) {
    const nowMuted = toggleMute();
    announce(nowMuted ? 'Sound off' : 'Sound on');
  }
  if (screen === 'title' && (input.startPressed || input.mousePressed)) {
    screen = 'play';
    state.screen = 'play';
    ensureAudio();
    announce('Day 1. Gather wood and stone — craft a campfire before night.');
  } else if (screen === 'play' && input.pausePressed) {
    screen = 'pause';
    state.screen = 'pause';
  } else if (screen === 'pause' && input.pausePressed) {
    screen = 'play';
    state.screen = 'play';
  } else if ((screen === 'win' || screen === 'lose') && input.restartPressed) {
    restart();
  } else if (screen === 'title' && input.restartPressed) {
    screen = 'play';
    state.screen = 'play';
  }
  if (screen === 'play') {
    acc += dt;
    const step = 1 / 60;
    let guard = 0;
    while (acc >= step && guard++ < 5) {
      state.step(step);
      acc -= step;
    }
    if (guard >= 5) acc = 0;
  }
  consumeEdges(input);
  render(ctx, state);
  requestAnimationFrame(frame);
}

// Staged screenshots: arrange the scene, then render it once ready.
const shot = shotName();
if (shot) {
  state.screen = 'play';
  screen = 'play';
  stageShot(state, shot, random);
  render(ctx, state);
} else {
  requestAnimationFrame(frame);
}

// Test + debug hook: the play-test drives the real game through this.
window.__game = {
  state,
  restart,
  CONFIG,
  version: 'ember-isle-1.0.0',
};
window.__shotReady = Boolean(shot);
