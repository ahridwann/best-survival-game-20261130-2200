// Ember Isle — everything the eye sees: the island, the survivor, the
// wolves, day and night, weather, the HUD and the title / pause / win /
// lose screens. Canvas 2D only, no images: every sprite is drawn code.
import { CONFIG, RECIPES, RESOURCE_COLORS, RESOURCE_NAMES } from './config.js';
import { clamp, distance, lerp } from './random.js';
import { daylight, isNight, objectiveText } from './world.js';
import { costText } from './crafting.js';

const TAU = Math.PI * 2;

// ---- helpers -------------------------------------------------------------
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  rr(ctx, x - 2, y - 2, w + 4, h + 4, 6);
  ctx.fill();
  ctx.fillStyle = '#222a33';
  rr(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) {
    rr(ctx, x, y, Math.max(6, w * clamp(frac, 0, 1)), h, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  if (text) {
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 8, y + h / 2 + 0.5);
  }
  ctx.textAlign = 'left';
}

// ---- world ----------------------------------------------------------------
function drawTerrain(ctx, world, cam, now) {
  const { x: cx, y: cy } = cam;
  // Sea.
  const sea = ctx.createLinearGradient(0, 0, 0, CONFIG.canvasHeight);
  sea.addColorStop(0, '#2b7d9c');
  sea.addColorStop(1, '#1d5f7d');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  // Animated wave rings around the island.
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const t = ((now * 0.12 + i / 3) % 1);
    const rx = 1180 + t * 260;
    const ry = 780 + t * 170;
    ctx.beginPath();
    ctx.ellipse(CONFIG.worldWidth / 2 - cx, CONFIG.worldHeight / 2 - cy, rx, ry, 0, 0, TAU);
    ctx.globalAlpha = 0.22 * (1 - t);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Sand beach: the island's ring.
  ctx.fillStyle = '#e8d29a';
  ctx.beginPath();
  ctx.ellipse(CONFIG.worldWidth / 2 - cx, CONFIG.worldHeight / 2 - cy, 1180, 780, 0, 0, TAU);
  ctx.fill();
  // Grass interior.
  ctx.fillStyle = '#79b657';
  ctx.beginPath();
  ctx.ellipse(CONFIG.worldWidth / 2 - cx, CONFIG.worldHeight / 2 - cy, 1060, 670, 0, 0, TAU);
  ctx.fill();
  // Grass tufts (deterministic speckles).
  ctx.fillStyle = 'rgba(60,120,50,0.35)';
  for (let i = 0; i < 220; i++) {
    const gx = ((i * 397) % 2100) + 150;
    const gy = ((i * 211) % 1300) + 150;
    if (distance(gx, gy, CONFIG.worldWidth / 2, CONFIG.worldHeight / 2) > 1040) continue;
    ctx.fillRect(gx - cx, gy - cy, 3, 6);
  }
  // Volcano: dark rock cone with a glowing crater.
  const v = world.volcano;
  const vx = v.x - cx;
  const vy = v.y - cy;
  const cone = ctx.createRadialGradient(vx, vy, 20, vx, vy, v.radius);
  cone.addColorStop(0, '#ff7a26');
  cone.addColorStop(0.25, '#8a4a3a');
  cone.addColorStop(1, '#4a3a38');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.arc(vx, vy, v.radius, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ff9a3d';
  ctx.beginPath();
  ctx.ellipse(vx, vy, 62, 40, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffd23d';
  ctx.beginPath();
  ctx.ellipse(vx, vy, 34, 20, 0, 0, TAU);
  ctx.fill();
  // Lava trickles.
  ctx.strokeStyle = '#ff7a26';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const a = -0.5 + i * 0.55;
    ctx.beginPath();
    ctx.moveTo(vx + Math.cos(a) * 40, vy + Math.sin(a) * 30);
    ctx.quadraticCurveTo(vx + Math.cos(a) * 110, vy + Math.sin(a) * 80, vx + Math.cos(a) * 165, vy + Math.sin(a) * 120);
    ctx.stroke();
  }
}

function drawNode(ctx, node, cam, now) {
  const x = node.x - cam.x;
  const y = node.y - cam.y;
  if (x < -80 || y < -80 || x > CONFIG.canvasWidth + 80 || y > CONFIG.canvasHeight + 80) return;
  if (node.kind === 'tree') {
    const sway = Math.sin(now * 0.8 + node.sway) * 0.05;
    ctx.strokeStyle = '#7a4a22';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 4, y - 26, x + 10, y - 46);
    ctx.stroke();
    ctx.fillStyle = node.hits >= 3 ? '#3f8f3a' : node.hits === 2 ? '#57a848' : '#7cc45e';
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.5 + sway;
      ctx.beginPath();
      ctx.moveTo(x + 10, y - 46);
      ctx.quadraticCurveTo(x + 10 + Math.cos(a) * 26, y - 46 + Math.sin(a) * 22, x + 10 + Math.cos(a) * 40, y - 46 + Math.sin(a) * 34);
      ctx.quadraticCurveTo(x + 10 + Math.cos(a) * 18, y - 46 + Math.sin(a) * 12, x + 10, y - 46);
      ctx.fill();
    }
    // Ember fruit glints.
    ctx.fillStyle = '#ff8c3b';
    ctx.beginPath();
    ctx.arc(x + 22, y - 38, 3.5, 0, TAU);
    ctx.arc(x - 4, y - 52, 3.5, 0, TAU);
    ctx.fill();
  } else if (node.kind === 'rock') {
    ctx.fillStyle = '#8d979e';
    ctx.beginPath();
    ctx.moveTo(x - node.size, y + 8);
    ctx.lineTo(x - node.size * 0.5, y - node.size);
    ctx.lineTo(x + node.size * 0.6, y - node.size * 0.8);
    ctx.lineTo(x + node.size, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#aab4bb';
    ctx.beginPath();
    ctx.moveTo(x - node.size * 0.5, y - node.size);
    ctx.lineTo(x + node.size * 0.6, y - node.size * 0.8);
    ctx.lineTo(x + node.size * 0.2, y - node.size * 0.3);
    ctx.lineTo(x - node.size * 0.2, y - node.size * 0.3);
    ctx.closePath();
    ctx.fill();
    // Crack marks show how many hits are left.
    ctx.strokeStyle = '#5d686f';
    ctx.lineWidth = 2;
    for (let i = 0; i < node.maxHits - node.hits; i++) {
      ctx.beginPath();
      ctx.moveTo(x - 8 + i * 8, y - 4);
      ctx.lineTo(x - 4 + i * 8, y + 6);
      ctx.stroke();
    }
  } else {
    const sway = Math.sin(now * 1.1 + node.sway) * 0.06;
    ctx.fillStyle = '#2f7d33';
    ctx.beginPath();
    ctx.arc(x - 12, y, 14, 0, TAU);
    ctx.arc(x + 10, y - 4, 15, 0, TAU);
    ctx.arc(x, y - 12, 14, 0, TAU);
    ctx.fill();
    if (node.berries > 0) {
      ctx.fillStyle = '#e5484d';
      for (let i = 0; i < node.berries * 3; i++) {
        const bx = x - 18 + ((i * 13) % 36);
        const by = y - 16 + ((i * 7) % 18);
        ctx.beginPath();
        ctx.arc(bx, by, 3.2, 0, TAU);
        ctx.fill();
      }
    }
    void sway;
  }
}

function drawStructure(ctx, s, cam, now) {
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  if (s.kind === 'campfire' || s.kind === 'signal') {
    const big = s.kind === 'signal';
    // Stone ring.
    ctx.fillStyle = '#8d979e';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * (big ? 26 : 18), y + Math.sin(a) * (big ? 16 : 11), big ? 7 : 5, 0, TAU);
      ctx.fill();
    }
    // Logs.
    ctx.strokeStyle = '#7a4a22';
    ctx.lineWidth = big ? 7 : 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 14, y + 4);
    ctx.lineTo(x + 14, y - 6);
    ctx.moveTo(x + 14, y + 4);
    ctx.lineTo(x - 14, y - 6);
    ctx.stroke();
    // Flames, flickering with time.
    const f = 1 + Math.sin(now * 9 + s.x) * 0.12;
    const h = (big ? 52 : 34) * f;
    const flame = ctx.createLinearGradient(x, y - h, x, y);
    flame.addColorStop(0, '#ffe23d');
    flame.addColorStop(0.5, '#ff8c1a');
    flame.addColorStop(1, '#e5481a');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.quadraticCurveTo(x + (big ? 20 : 13), y - h * 0.45, x + 4, y - 4);
    ctx.quadraticCurveTo(x - (big ? 20 : 13), y - h * 0.45, x, y - h);
    ctx.fill();
    if (big) {
      // Signal smoke column.
      ctx.fillStyle = 'rgba(230,235,238,0.5)';
      ctx.beginPath();
      ctx.ellipse(x + 14, y - 120, 26, 60, 0.12, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(230,235,238,0.35)';
      ctx.beginPath();
      ctx.ellipse(x + 30, y - 190, 34, 70, 0.18, 0, TAU);
      ctx.fill();
    }
  } else if (s.kind === 'shelter') {
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.moveTo(x - 46, y + 18);
    ctx.lineTo(x - 30, y - 34);
    ctx.lineTo(x + 30, y - 34);
    ctx.lineTo(x + 46, y + 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a9713a';
    ctx.beginPath();
    ctx.moveTo(x - 30, y - 34);
    ctx.lineTo(x, y - 52);
    ctx.lineTo(x + 30, y - 34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2b1d12';
    ctx.beginPath();
    ctx.arc(x, y + 4, 12, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#5d3a1a';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 14, y - 30);
      ctx.lineTo(x + i * 18, y + 14);
      ctx.stroke();
    }
  }
}

function drawWolf(ctx, w, cam, now, night) {
  const x = w.x - cam.x;
  const y = w.y - cam.y;
  if (x < -60 || y < -60 || x > CONFIG.canvasWidth + 60 || y > CONFIG.canvasHeight + 60) return;
  const run = Math.sin(now * 10 + w.seed) * 3;
  ctx.save();
  ctx.translate(x, y);
  if (w.flash > 0) ctx.globalAlpha = 0.7;
  // Tail.
  ctx.strokeStyle = '#6d7278';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-16, -2);
  ctx.quadraticCurveTo(-30, -6 + run, -34, -14 + run);
  ctx.stroke();
  // Body.
  ctx.fillStyle = '#7d838a';
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 13, 0, 0, TAU);
  ctx.fill();
  // Head + ears + snout.
  ctx.fillStyle = '#8b9198';
  ctx.beginPath();
  ctx.arc(22, -6, 11, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16, -14);
  ctx.lineTo(19, -24);
  ctx.lineTo(24, -15);
  ctx.closePath();
  ctx.moveTo(26, -15);
  ctx.lineTo(29, -25);
  ctx.lineTo(33, -15);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6d7278';
  ctx.beginPath();
  ctx.ellipse(32, -3, 8, 5, 0, 0, TAU);
  ctx.fill();
  // Eyes: red at night, amber by day.
  ctx.fillStyle = night ? '#ff3b30' : '#ffb020';
  ctx.beginPath();
  ctx.arc(24, -8, 2.4, 0, TAU);
  ctx.fill();
  // Legs.
  ctx.strokeStyle = '#6d7278';
  ctx.lineWidth = 4;
  for (const lx of [-14, -6, 8, 16]) {
    ctx.beginPath();
    ctx.moveTo(lx, 8);
    ctx.lineTo(lx + (lx % 2 === 0 ? run : -run) * 0.4, 18);
    ctx.stroke();
  }
  ctx.restore();
  // Stalking marker: a red "!" when it is about to bite.
  if (w.state === 'attack') {
    ctx.fillStyle = '#ff3b30';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', x, y - 34);
  }
}

function drawPlayer(ctx, p, cam, now) {
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  const bob = p.moving ? Math.sin(now * 12) * 2 : 0;
  ctx.save();
  ctx.translate(x, y + bob * 0.4);
  if (p.hurtFlash > 0) ctx.globalAlpha = 0.55 + 0.45 * Math.sin(now * 40);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 16, 16, 6, 0, 0, TAU);
  ctx.fill();
  // Legs.
  ctx.strokeStyle = '#3a4a5a';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  const step = p.moving ? Math.sin(now * 12) * 6 : 0;
  ctx.beginPath();
  ctx.moveTo(-5, 4);
  ctx.lineTo(-5 + step, 16);
  ctx.moveTo(5, 4);
  ctx.lineTo(5 - step, 16);
  ctx.stroke();
  // Body: ember-orange shirt.
  ctx.fillStyle = '#e8722a';
  rr(ctx, -11, -14, 22, 20, 7);
  ctx.fill();
  ctx.fillStyle = '#c85a1a';
  ctx.fillRect(-11, 2, 22, 4);
  // Head + hair.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(0, -22, 10, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2b1d12';
  ctx.beginPath();
  ctx.arc(0, -24, 10, Math.PI, TAU);
  ctx.fill();
  // Spear in hand, swinging when attacking.
  const swing = p.attackAnim > 0 ? Math.sin((0.28 - p.attackAnim) / 0.28 * Math.PI) * -1.2 : 0;
  const armA = p.facing + swing;
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(Math.cos(p.facing) * 10, -6 + Math.sin(p.facing) * 10);
  ctx.lineTo(Math.cos(armA) * 34, -6 + Math.sin(armA) * 34);
  ctx.stroke();
  if (p.hasSpear) {
    ctx.fillStyle = '#c8ccd0';
    ctx.beginPath();
    ctx.moveTo(Math.cos(armA) * 34, -6 + Math.sin(armA) * 34);
    ctx.lineTo(Math.cos(armA) * 46, -6 + Math.sin(armA) * 46);
    ctx.lineTo(Math.cos(armA + 0.35) * 36, -6 + Math.sin(armA + 0.35) * 36);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Eating / gathering ring.
  if (p.eating > 0) {
    ctx.strokeStyle = '#ffb3a0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y - 8, 24, 0, TAU * (1 - p.eating / 0.4));
    ctx.stroke();
  }
}

const nightCanvas = document.createElement('canvas');
nightCanvas.width = CONFIG.canvasWidth;
nightCanvas.height = CONFIG.canvasHeight;

function drawNight(ctx, world, player, cam) {
  const light = daylight(world);
  const dark = clamp(1 - light, 0, 0.82);
  if (dark <= 0.02 && world.lightning <= 0) return;
  const off = nightCanvas;
  const o = off.getContext('2d');
  o.clearRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  o.fillStyle = `rgba(6,10,38,${dark})`;
  o.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  o.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, strength) => {
    const g = o.createRadialGradient(x, y, 10, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    o.fillStyle = g;
    o.beginPath();
    o.arc(x, y, r, 0, TAU);
    o.fill();
  };
  hole(player.x - cam.x, player.y - cam.y, 190, 0.85);
  for (const s of world.structures) {
    if (s.kind === 'campfire') hole(s.x - cam.x, s.y - cam.y, 230, 0.95);
    if (s.kind === 'signal') hole(s.x - cam.x, s.y - cam.y, 280, 0.95);
    if (s.kind === 'shelter') hole(s.x - cam.x, s.y - cam.y, 110, 0.6);
  }
  ctx.drawImage(off, 0, 0);
  if (world.lightning > 0) {
    ctx.fillStyle = `rgba(220,230,255,${world.lightning * 2.2})`;
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  }
}

function drawRain(ctx, world, now) {
  if (!world.storm) return;
  ctx.strokeStyle = 'rgba(180,200,220,0.5)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 90; i++) {
    const rx = ((i * 173 + now * 900) % (CONFIG.canvasWidth + 40)) - 20;
    const ry = ((i * 97 + now * 1400) % (CONFIG.canvasHeight + 40)) - 20;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 6, ry + 18);
    ctx.stroke();
  }
}

// ---- HUD ------------------------------------------------------------------
function drawHUD(ctx, state) {
  const { world, player, wolves } = state;
  const W = CONFIG.canvasWidth;
  const night = isNight(world);

  // Day + clock dial, top-left.
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  rr(ctx, 14, 12, 250, 64, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`DAY ${world.day} / 3`, 28, 32);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = night ? '#9db4ff' : '#ffd97d';
  ctx.fillText(night ? 'Night — wolves hunt' : world.storm ? 'Storm — cold bites' : 'Daylight — gather & build', 28, 56);
  // Sun/moon arc.
  const cxp = 236;
  const cyp = 44;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cxp, cyp, 18, Math.PI, 0);
  ctx.stroke();
  const a = Math.PI - world.timeOfDay * Math.PI;
  const px = cxp + Math.cos(a) * 18;
  const py = cyp - Math.sin(a) * 18;
  ctx.fillStyle = night ? '#dfe6ff' : '#ffd23d';
  ctx.beginPath();
  ctx.arc(px, py, 7, 0, TAU);
  ctx.fill();

  // Vital bars, top-left under the dial.
  const bx = 14;
  let by = 86;
  bar(ctx, bx, by, 250, 20, player.health / 100, '#e5484d', '♥ Health', `${Math.ceil(player.health)}`);
  by += 26;
  bar(ctx, bx, by, 250, 20, player.hunger / 100, '#ff8c1a', '🍖 Hunger', `${Math.ceil(player.hunger)}`);
  by += 26;
  bar(ctx, bx, by, 250, 20, player.stamina / 100, '#4caf50', '⚡ Stamina', `${Math.ceil(player.stamina)}`);
  if (night || player.warmth < 70 || world.storm) {
    by += 26;
    bar(ctx, bx, by, 250, 20, player.warmth / 100, '#4da3ff', '🔥 Warmth', `${Math.ceil(player.warmth)}`);
  }

  // Objective, top-center.
  const obj = objectiveText(world, player);
  ctx.font = 'bold 15px system-ui, sans-serif';
  const ow = ctx.measureText(obj).width + 28;
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  rr(ctx, (W - ow) / 2, 12, ow, 30, 10);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(obj, W / 2, 28);

  // Inventory, bottom-left.
  const inv = player.inventory;
  const items = [
    ['wood', '🪵'],
    ['stone', '🪨'],
    ['berries', '🫐'],
    ['meat', '🍖'],
  ];
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  rr(ctx, 14, CONFIG.canvasHeight - 66, 46 * items.length + 14 + (player.hasSpear ? 52 : 0), 52, 10);
  ctx.fill();
  ctx.textAlign = 'center';
  items.forEach(([res, icon], i) => {
    const ix = 14 + 7 + i * 46 + 20;
    const iy = CONFIG.canvasHeight - 40;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(icon, ix, iy - 4);
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(String(inv[res]), ix, iy + 16);
  });
  if (player.hasSpear) {
    const ix = 14 + 7 + items.length * 46 + 24;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('🗡', ix, CONFIG.canvasHeight - 44);
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = '#ffd97d';
    ctx.fillText('SPEAR', ix, CONFIG.canvasHeight - 24);
  }
  ctx.textAlign = 'left';
  ctx.font = '11px system-ui, sans-serif';
  const invLabel = 'INVENTORY — Q eats food';
  const invLabelW = ctx.measureText(invLabel).width + 12;
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  rr(ctx, 14, CONFIG.canvasHeight - 86, invLabelW, 16, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(invLabel, 20, CONFIG.canvasHeight - 78);

  // Crafting panel, bottom-right.
  const panelW = 300;
  const panelH = 24 + RECIPES.length * 34 + 8;
  const px0 = W - panelW - 14;
  const py0 = CONFIG.canvasHeight - panelH - 14;
  ctx.fillStyle = 'rgba(10,14,20,0.78)';
  rr(ctx, px0, py0, panelW, panelH, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CRAFT  (keys 1–4)', px0 + 12, py0 + 18);
  RECIPES.forEach((r, i) => {
    const ry = py0 + 30 + i * 34;
    const afford = Object.entries(r.cost).every(([res, n]) => (inv[res] || 0) >= n)
      && !(r.id === 'spear' && player.hasSpear)
      && !(r.id === 'signal' && world.day < CONFIG.signalFireDay);
    ctx.fillStyle = afford ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.03)';
    rr(ctx, px0 + 6, ry - 12, panelW - 12, 28, 6);
    ctx.fill();
    ctx.fillStyle = afford ? '#ffe9a8' : 'rgba(255,255,255,0.45)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`[${r.key}] ${r.name}`, px0 + 14, ry + 3);
    ctx.textAlign = 'right';
    ctx.fillStyle = afford ? '#fff' : 'rgba(255,255,255,0.45)';
    ctx.fillText(costText(r), px0 + panelW - 14, ry + 3);
    ctx.textAlign = 'left';
  });

  // Gather prompt above the player.
  if (player.gatherTarget && !player.dead && !player.won) {
    const t = player.gatherTarget;
    const label = t.kind === 'tree' ? 'E — Chop wood' : t.kind === 'rock' ? 'E — Mine stone' : 'E — Pick berries';
    ctx.font = 'bold 14px system-ui, sans-serif';
    const tw = ctx.measureText(label).width + 18;
    const gx = clamp(player.x - state.cam.x - tw / 2, 8, W - tw - 8);
    ctx.fillStyle = 'rgba(10,14,20,0.8)';
    rr(ctx, gx, player.y - state.cam.y - 78, tw, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(label, gx + tw / 2, player.y - state.cam.y - 64);
    ctx.textAlign = 'left';
  }

  // Edge arrows: wolves the camera cannot see yet.
  for (const w of wolves) {
    const sx = w.x - state.cam.x;
    const sy = w.y - state.cam.y;
    if (sx > -20 && sx < W + 20 && sy > -20 && sy < CONFIG.canvasHeight + 20) continue;
    const ax = clamp(sx, 30, W - 30);
    const ay = clamp(sy, 30, CONFIG.canvasHeight - 30);
    const a = Math.atan2(sy - ay, sx - ax);
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(a);
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ff3b30';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WOLF', ax, ay + 22);
    ctx.textAlign = 'left';
  }

  // Low-health vignette + hurt flash.
  if (player.health < 30 || player.hurtFlash > 0) {
    const alpha = player.hurtFlash > 0 ? 0.28 : (30 - player.health) / 30 * 0.22;
    const vg = ctx.createRadialGradient(W / 2, CONFIG.canvasHeight / 2, 240, W / 2, CONFIG.canvasHeight / 2, 720);
    vg.addColorStop(0, 'rgba(200,30,30,0)');
    vg.addColorStop(1, `rgba(200,30,30,${alpha})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, CONFIG.canvasHeight);
  }
  // Hunger warning.
  if (player.hunger < 25 && !player.dead) {
    ctx.fillStyle = '#ff9a3d';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ STARVING — press Q to eat', W / 2, 56);
    ctx.textAlign = 'left';
  }
}

// ---- screens ----------------------------------------------------------------
function drawTitle(ctx, state) {
  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;
  ctx.fillStyle = 'rgba(8,12,24,0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('EMBER ISLE', W / 2, 190);
  ctx.fillStyle = '#fff';
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText('Stranded on a volcanic island. Survive 3 days. Escape.', W / 2, 240);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('Gather wood, stone & berries — craft a campfire, a shelter, a spear —', W / 2, 286);
  ctx.fillText('then light the SIGNAL FIRE on Day 3 and flag down the rescue boat.', W / 2, 310);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '15px system-ui, sans-serif';
  const lines = [
    'WASD / arrows — move      Shift — sprint      E — gather      Q — eat',
    'Click / Space — attack with spear      1–4 — craft      P — pause      M — mute',
    'Night brings cold and wolves. Stay near your campfire. Storms bite harder.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 372 + i * 26));
  const pulse = 0.65 + 0.35 * Math.sin(state.now * 3);
  ctx.fillStyle = `rgba(255,233,168,${pulse})`;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Click or press Enter to begin', W / 2, 500);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('An original survival game — gather, craft, survive. Made for the make.fun bounty.', W / 2, 660);
  ctx.textAlign = 'left';
}

function drawPause(ctx) {
  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;
  ctx.fillStyle = 'rgba(8,12,24,0.66)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('PAUSED', W / 2, H / 2 - 10);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('Press P to keep surviving', W / 2, H / 2 + 34);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, state, won) {
  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;
  const { world, player } = state;
  ctx.fillStyle = won ? 'rgba(10,26,18,0.72)' : 'rgba(26,10,12,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#7dff9a' : '#ff6b5e';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText(won ? 'RESCUED!' : 'THE ISLE CLAIMS YOU', W / 2, 220);
  ctx.fillStyle = '#fff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(
    won
      ? 'Your signal fire cut the dusk — the rescue boat saw the smoke.'
      : player.hunger <= 0
        ? 'Hunger won. The island keeps its secrets.'
        : player.warmth <= 0
          ? 'The cold night took you. The campfire was so close.'
          : 'The wolves were faster tonight.',
    W / 2, 272,
  );
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  const s = world.stats;
  const lines = [
    `Survived to Day ${world.day} of 3`,
    `Gathered ${s.gathered} resources  •  Crafted ${s.crafted} things  •  Wolves beaten ${s.wolvesBeaten}  •  Meals eaten ${s.eaten}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 340 + i * 30));
  const pulse = 0.65 + 0.35 * Math.sin(state.now * 3);
  ctx.fillStyle = `rgba(255,233,168,${pulse})`;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press R to play again', W / 2, 450);
  ctx.textAlign = 'left';
}

// ---- frame ------------------------------------------------------------------
export function render(ctx, state) {
  const { world, player, wolves, cam, now, screen } = state;
  ctx.clearRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  drawTerrain(ctx, world, cam, now);
  for (const s of world.structures) drawStructure(ctx, s, cam, now);
  for (const p of world.pickups) {
    const x = p.x - cam.x;
    const y = p.y - cam.y + Math.sin(now * 3 + p.bob) * 3;
    ctx.fillStyle = '#d97b6c';
    ctx.beginPath();
    ctx.ellipse(x, y, 10, 7, 0.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f2e6d8';
    ctx.beginPath();
    ctx.arc(x + 8, y - 4, 3, 0, TAU);
    ctx.fill();
  }
  for (const n of world.nodes) drawNode(ctx, n, cam, now);
  for (const w of wolves) drawWolf(ctx, w, cam, now, isNight(world));
  drawPlayer(ctx, player, cam, now);
  // Particles + floaters.
  for (const p of world.particles) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    ctx.globalAlpha = p.kind === 'smoke' ? a * 0.5 : a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, p.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of world.floaters) {
    ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  drawNight(ctx, world, player, cam);
  drawRain(ctx, world, now);
  if (screen === 'play' || screen === 'pause') drawHUD(ctx, state);
  if (screen === 'title') drawTitle(ctx, state);
  if (screen === 'pause') drawPause(ctx);
  if (screen === 'win') drawEnd(ctx, state, true);
  if (screen === 'lose') drawEnd(ctx, state, false);
}
