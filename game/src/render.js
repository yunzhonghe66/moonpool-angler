// Moonpool Angler — all drawing. One 1280x480 canvas, painterly flat shapes
// with gradients and glow: dusk sky, layered hills, a lantern-lit pier, the
// angler, visible fish under a translucent surface, and the HUD / log / shop
// panels that show what the day was worth.

import {
  W, H, WATER_Y, PIER_X, CAST_MIN_X, CAST_MAX_X,
  ZONES, RARITIES, SHOP, DAYS,
} from './config.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.save();
  ctx.fillStyle = `rgba(16, 26, 43, ${alpha})`;
  rr(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 200, 87, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function text(ctx, str, x, y, { size = 16, color = '#f4ead8', align = 'left', weight = 600, font = 'Georgia, serif' } = {}) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

// Deterministic starfield / hill silhouettes (same every frame).
const STARS = Array.from({ length: 90 }, (_, i) => ({
  x: (i * 137.5) % W, y: (i * 61.7) % 190, r: 0.7 + ((i * 29) % 10) / 7,
  tw: (i % 7) / 7,
}));

export function drawFish(ctx, species, x, y, scale, dir, time, alpha = 1, glow = false) {
  const s = scale * species.size;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * s, s);
  ctx.globalAlpha = alpha;
  const wag = Math.sin(time * 7 + x * 0.02) * 0.16;
  if (glow) {
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 58);
    g.addColorStop(0, 'rgba(255,200,87,0.35)');
    g.addColorStop(1, 'rgba(255,200,87,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 2); ctx.fill();
  }
  // Tail fin
  ctx.fillStyle = species.fin;
  ctx.save();
  ctx.translate(-34, 0);
  ctx.rotate(wag);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-20, -17, -27, -21);
  ctx.quadraticCurveTo(-19, 0, -27, 21);
  ctx.quadraticCurveTo(-20, 17, 0, 0);
  ctx.fill();
  ctx.restore();
  // Body
  const bodyGrad = ctx.createLinearGradient(0, -18, 0, 18);
  bodyGrad.addColorStop(0, species.body);
  bodyGrad.addColorStop(0.62, species.body);
  bodyGrad.addColorStop(1, species.belly);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(42, 0);
  ctx.quadraticCurveTo(18, -19, -14, -15);
  ctx.quadraticCurveTo(-36, -8, -36, 0);
  ctx.quadraticCurveTo(-36, 8, -14, 15);
  ctx.quadraticCurveTo(18, 19, 42, 0);
  ctx.fill();
  // Dorsal + pectoral fins
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(6, -14);
  ctx.quadraticCurveTo(-4, -27, -18, -15);
  ctx.quadraticCurveTo(-6, -11, 6, -14);
  ctx.fill();
  ctx.save();
  ctx.translate(12, 8);
  ctx.rotate(0.5 + wag * 0.7);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-13, 12, -20, 10);
  ctx.quadraticCurveTo(-10, -2, 0, 0);
  ctx.fill();
  ctx.restore();
  // Scale arcs
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(16 - i * 13, 0, 11, -0.9, 0.9);
    ctx.stroke();
  }
  // Gill + eye + mouth
  ctx.strokeStyle = 'rgba(20,30,40,0.35)';
  ctx.beginPath(); ctx.arc(24, 0, 12, -1.1, 1.1); ctx.stroke();
  ctx.fillStyle = '#14202e';
  ctx.beginPath(); ctx.arc(31, -4, 3.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(32, -5, 1.1, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,40,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(40, 2, 4, 0.4, 2.4); ctx.stroke();
  ctx.restore();
}

function drawSky(ctx, world) {
  const t = world.time;
  const sky = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  sky.addColorStop(0, '#1b2a52');
  sky.addColorStop(0.45, '#4a3a6e');
  sky.addColorStop(0.78, '#b45a6e');
  sky.addColorStop(1, '#f2a65a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, WATER_Y);
  for (const s of STARS) {
    const a = 0.35 + 0.45 * Math.abs(Math.sin(t * 0.8 + s.tw * 6));
    ctx.fillStyle = `rgba(255,246,220,${a * clamp(1 - s.y / 210, 0, 1)})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  // Moon with halo, upper right.
  const mx = 1085, my = 74;
  const halo = ctx.createRadialGradient(mx, my, 10, mx, my, 120);
  halo.addColorStop(0, 'rgba(255,240,200,0.5)');
  halo.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(mx, my, 120, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fdf3d8';
  ctx.beginPath(); ctx.arc(mx, my, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(220,200,160,0.5)';
  for (const [dx, dy, r] of [[-10, -6, 7], [12, 10, 5], [4, -16, 4]]) {
    ctx.beginPath(); ctx.arc(mx + dx, my + dy, r, 0, Math.PI * 2); ctx.fill();
  }
  // Layered hills.
  const hills = [
    { base: WATER_Y - 58, amp: 46, color: '#3d3468', seed: 0.9 },
    { base: WATER_Y - 26, amp: 34, color: '#2c2a52', seed: 2.4 },
    { base: WATER_Y - 4, amp: 20, color: '#1e2444', seed: 4.1 },
  ];
  for (const hill of hills) {
    ctx.fillStyle = hill.color;
    ctx.beginPath();
    ctx.moveTo(0, WATER_Y);
    for (let x = 0; x <= W; x += 32) {
      const y = hill.base - Math.abs(Math.sin(x * 0.004 + hill.seed)) * hill.amp
        - Math.sin(x * 0.013 + hill.seed * 2) * 7;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, WATER_Y);
    ctx.closePath();
    ctx.fill();
  }
  // A far lighthouse blinking on the right headland.
  const lx = 1218, ly = WATER_Y - 66;
  ctx.fillStyle = '#141c36';
  ctx.fillRect(lx - 7, ly, 14, 66);
  ctx.fillStyle = '#e8e2d0';
  ctx.fillRect(lx - 7, ly + 14, 14, 9);
  ctx.fillRect(lx - 7, ly + 34, 14, 9);
  const blink = Math.pow(Math.max(0, Math.sin(t * 0.9)), 6);
  if (blink > 0.02) {
    const beam = ctx.createRadialGradient(lx, ly - 4, 2, lx, ly - 4, 90);
    beam.addColorStop(0, `rgba(255,236,170,${0.75 * blink})`);
    beam.addColorStop(1, 'rgba(255,236,170,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.arc(lx, ly - 4, 90, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(lx, ly - 4, 4.5, 0, Math.PI * 2); ctx.fill();
}

function drawWater(ctx, world) {
  const t = world.time;
  const grad = ctx.createLinearGradient(0, WATER_Y, 0, H);
  grad.addColorStop(0, '#2a6f83');
  grad.addColorStop(0.35, '#1d5570');
  grad.addColorStop(1, '#0d2c4a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // Zone tints under the surface, so depth choice is visible.
  for (const z of ZONES) {
    ctx.fillStyle = z.tint + '33';
    ctx.fillRect(z.from, WATER_Y, z.to - z.from, H - WATER_Y);
  }
  // Moon glitter path.
  for (let i = 0; i < 46; i++) {
    const y = WATER_Y + 6 + i * 3.8;
    const spread = 14 + i * 2.6;
    const x = 1085 + Math.sin(i * 12.9898) * spread + Math.sin(t * 1.6 + i) * 5;
    const len = 8 + ((i * 37) % 26);
    ctx.fillStyle = `rgba(255,232,170,${0.34 - i * 0.005})`;
    ctx.fillRect(x - len / 2, y, len, 2);
  }
  // Sunset glitter on the left.
  for (let i = 0; i < 26; i++) {
    const y = WATER_Y + 8 + i * 6;
    const x = 430 + Math.sin(i * 7.13) * (30 + i * 3) + Math.sin(t * 1.3 + i * 2) * 6;
    ctx.fillStyle = `rgba(242,166,90,${0.3 - i * 0.009})`;
    ctx.fillRect(x, y, 16 + (i % 5) * 6, 2);
  }
  // Surface wave lines.
  ctx.strokeStyle = 'rgba(190,230,235,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 16) {
    const y = WATER_Y + Math.sin(x * 0.045 + t * 2.2) * 1.8;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // Underwater plants and rocks along the bottom.
  for (let i = 0; i < 26; i++) {
    const x = 330 + i * 37 + Math.sin(i * 9.7) * 12;
    const hgt = 26 + ((i * 53) % 44);
    ctx.strokeStyle = i % 3 ? 'rgba(46,125,106,0.75)' : 'rgba(64,150,110,0.8)';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.quadraticCurveTo(
      x + Math.sin(t * 1.1 + i) * 7, H - hgt * 0.6,
      x + Math.sin(t * 1.1 + i + 0.8) * 11, H - hgt,
    );
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(24,44,66,0.9)';
  for (const [x, w, h] of [[420, 90, 22], [700, 130, 30], [1010, 110, 26], [1180, 80, 20]]) {
    ctx.beginPath();
    ctx.ellipse(x, H - 2, w / 2, h, 0, Math.PI, 0);
    ctx.fill();
  }
  // Bubbles rising.
  ctx.fillStyle = 'rgba(200,235,245,0.5)';
  for (let i = 0; i < 18; i++) {
    const x = 380 + ((i * 173) % 820);
    const y = H - ((t * (14 + (i % 5) * 5) + i * 47) % (H - WATER_Y - 16));
    ctx.beginPath(); ctx.arc(x + Math.sin(t * 2 + i) * 3, y, 1.6 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
}

function drawPierAndAngler(ctx, world) {
  const t = world.time;
  const deckY = WATER_Y - 6;
  // Pilings + deck planks.
  ctx.fillStyle = '#3a2a20';
  for (const x of [26, 96, 166, 236, 300]) ctx.fillRect(x, deckY, 13, H - deckY);
  ctx.fillStyle = '#5a4030';
  ctx.fillRect(0, deckY - 10, 330, 12);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let x = 8; x < 330; x += 34) ctx.fillRect(x, deckY - 10, 2, 12);
  ctx.fillStyle = '#6e4f38';
  ctx.fillRect(0, deckY - 13, 330, 4);
  // Crates, bucket, coiled rope.
  ctx.fillStyle = '#7a5a3a';
  ctx.fillRect(38, deckY - 42, 34, 30);
  ctx.fillRect(52, deckY - 66, 28, 26);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.strokeRect(38, deckY - 42, 34, 30);
  ctx.strokeRect(52, deckY - 66, 28, 26);
  ctx.fillStyle = '#8a94a0';
  ctx.beginPath();
  ctx.moveTo(112, deckY - 12); ctx.lineTo(138, deckY - 12);
  ctx.lineTo(134, deckY - 34); ctx.lineTo(116, deckY - 34);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#c8a878';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(168, deckY - 14, 17, 6, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(168, deckY - 18, 12, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
  // Lantern posts (more glow with the lantern upgrade).
  const lanternLevel = world.upgrades.lantern;
  for (const x of [86, 306]) {
    ctx.fillStyle = '#2c2018';
    ctx.fillRect(x - 3, deckY - 96, 6, 86);
    const flicker = 0.9 + Math.sin(t * 9 + x) * 0.06 + Math.sin(t * 23 + x) * 0.04;
    const radius = (58 + lanternLevel * 26) * flicker;
    const g = ctx.createRadialGradient(x, deckY - 104, 3, x, deckY - 104, radius);
    g.addColorStop(0, 'rgba(255,196,96,0.75)');
    g.addColorStop(0.35, 'rgba(255,166,66,0.28)');
    g.addColorStop(1, 'rgba(255,166,66,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, deckY - 104, radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    rr(ctx, x - 8, deckY - 116, 16, 22, 4); ctx.fill();
    ctx.fillStyle = '#2c2018';
    ctx.fillRect(x - 10, deckY - 120, 20, 5);
    ctx.fillRect(x - 10, deckY - 96, 20, 4);
    // Lantern reflection shimmering below.
    ctx.fillStyle = 'rgba(255,186,92,0.3)';
    for (let i = 0; i < 7; i++) {
      const y = WATER_Y + 8 + i * 11;
      const w = 22 - i * 2 + Math.sin(t * 3 + i + x) * 5;
      ctx.fillRect(x - w / 2, y, w, 2.4);
    }
  }

  // The angler: coat, hat, scarf, boots, and a rod that bends with tension.
  const ax = PIER_X, ay = deckY - 12;
  const lean = world.phase === 'fight' ? -world.rodBend * 7
    : world.phase === 'charging' ? 4 + world.power * 0.05 : Math.sin(t * 1.4) * 1.2;
  ctx.save();
  ctx.translate(ax, ay);
  // legs + boots
  ctx.fillStyle = '#33415c';
  ctx.fillRect(-11, -34, 9, 34);
  ctx.fillRect(3, -34, 9, 34);
  ctx.fillStyle = '#241a12';
  ctx.fillRect(-14, -5, 14, 6);
  ctx.fillRect(2, -5, 15, 6);
  // coat
  ctx.fillStyle = '#b4503c';
  ctx.beginPath();
  ctx.moveTo(-14 + lean * 0.4, -78);
  ctx.quadraticCurveTo(0 + lean, -86, 14 + lean * 0.4, -78);
  ctx.lineTo(17, -30);
  ctx.quadraticCurveTo(0, -24, -17, -30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(-2 + lean * 0.4, -80, 3, 50);
  // scarf
  ctx.fillStyle = '#ffc857';
  rr(ctx, -11 + lean * 0.6, -88, 22, 9, 4); ctx.fill();
  ctx.fillRect(-15 + lean * 0.6 + Math.sin(t * 2.4) * 2, -82, 7, 20);
  // head + hat
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(lean * 0.7, -97, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e4a63';
  ctx.beginPath(); ctx.ellipse(lean * 0.7, -104, 19, 5.5, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(lean * 0.7, -106, 11.5, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#ffc857';
  ctx.fillRect(lean * 0.7 - 11.5, -108, 23, 3.4);
  // arms toward the rod grip
  const gripX = 26 + lean, gripY = -72;
  ctx.strokeStyle = '#a04734';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(8 + lean * 0.5, -74); ctx.lineTo(gripX, gripY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4 + lean * 0.5, -66); ctx.lineTo(gripX - 9, gripY + 7); ctx.stroke();
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(gripX, gripY, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Rod: quadratic curve, tip rises and bends back under load.
  const grip = { x: ax + 26 + lean, y: ay - 72 };
  const bend = world.rodBend;
  const tip = {
    x: grip.x + 118 - bend * 34,
    y: grip.y - 74 + bend * 40 + (world.phase === 'charging' ? -world.power * 0.22 : 0),
  };
  const ctrl = { x: grip.x + 66, y: grip.y - 58 + bend * 26 };
  ctx.strokeStyle = '#4a3423';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(grip.x - 16, grip.y + 9);
  ctx.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,160,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(grip.x - 16, grip.y + 7);
  ctx.quadraticCurveTo(ctrl.x, ctrl.y - 2, tip.x, tip.y - 1);
  ctx.stroke();
  // Reel
  ctx.fillStyle = '#c8ccd4';
  ctx.beginPath(); ctx.arc(grip.x + 4, grip.y + 10, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a6470';
  ctx.beginPath(); ctx.arc(grip.x + 4, grip.y + 10, 3, 0, Math.PI * 2); ctx.fill();
  return tip;
}

function drawLineAndBobber(ctx, world, tip) {
  const t = world.time;
  const b = world.bobber;
  if (world.phase === 'aim' || world.phase === 'charging') {
    // Aim marker: ripple ring + zone label at the chosen spot.
    const zone = ZONES.find((z) => world.aimX >= z.from && world.aimX < z.to) || ZONES[2];
    const pulse = 1 + Math.sin(t * 3.4) * 0.12;
    ctx.strokeStyle = 'rgba(255,200,87,0.9)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(world.aimX, WATER_Y + 3, 30 * pulse, 8 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,200,87,0.45)';
    ctx.beginPath(); ctx.ellipse(world.aimX, WATER_Y + 3, 17 * pulse, 4.6 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    text(ctx, zone.name, world.aimX, WATER_Y - 26, { size: 15, color: '#ffe2a0', align: 'center', weight: 700 });
    // Dangling lure under the rod tip.
    const lx = tip.x + Math.sin(t * 1.8) * 5;
    const ly = tip.y + 44;
    ctx.strokeStyle = 'rgba(240,240,230,0.75)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(lx, ly); ctx.stroke();
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath(); ctx.arc(lx, ly + 4, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(lx, ly + 1, 5, Math.PI, 0); ctx.fill();
    return;
  }
  if (!b) return;
  // The line: taut and coloured by tension during a fight, slack otherwise.
  const fighting = world.phase === 'fight';
  const tension = fighting ? world.tension : 18;
  const lineColor = tension > 86 ? '#ff6a5a' : tension > 62 ? '#ffb84c' : 'rgba(245,245,235,0.92)';
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = fighting ? 2.2 : 1.5;
  const sag = fighting ? clamp(26 - tension * 0.3, 0, 26) : 34;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + b.x) / 2, Math.max(tip.y, b.y) + sag, b.x, b.y - 4);
  ctx.stroke();
  if (fighting && world.hookedFish) {
    // Leader from bobber down to the fish's mouth.
    ctx.strokeStyle = 'rgba(245,245,235,0.65)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(world.hookedFish.x + world.hookedFish.dir * 34 * world.hookedFish.species.size, world.hookedFish.y - 2);
    ctx.stroke();
  }
  // Bobber, dipping on nibbles and vanishing on the bite.
  const dip = world.phase === 'bite' ? 9 : (b.dip || 0) * 6 + Math.sin(t * 2.6 + b.x) * 1.6;
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath(); ctx.arc(b.x, b.y - 3 + dip, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(b.x, b.y - 5 + dip, 6.5, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(b.x - 1.2, b.y - 17 + dip, 2.4, 9);
}

function drawHud(ctx, world) {
  const day = world.day;
  panel(ctx, 14, 12, 560, 54, 0.78);
  text(ctx, `Day ${day.day} of 5`, 30, 30, { size: 19, color: '#ffe2a0', weight: 700 });
  text(ctx, day.label, 30, 52, { size: 13.5, color: '#b8c9d9', weight: 500 });
  // Coins + quota progress
  const qx = 252, qw = 300;
  text(ctx, `● ${world.coins}`, qx, 30, { size: 18, color: '#ffc857', weight: 700 });
  text(ctx, `quota ${world.earnedToday} / ${day.quota}`, qx + qw, 30, { size: 14, color: '#cfe0ea', align: 'right' });
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  rr(ctx, qx, 44, qw, 11, 5); ctx.fill();
  const frac = clamp(world.earnedToday / day.quota, 0, 1);
  ctx.fillStyle = frac >= 1 ? '#7fd08a' : '#ffc857';
  if (frac > 0) { rr(ctx, qx, 44, Math.max(11, qw * frac), 11, 5); ctx.fill(); }
  // Evening clock: a sun/moon arc draining to dark.
  const total = day.seconds + world.stats.dayBonus;
  const left = clamp(world.timeLeft / total, 0, 1);
  const cx = 616, cy = 39;
  panel(ctx, 588, 12, 104, 54, 0.78);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx, cy + 12, 24, Math.PI, 0); ctx.stroke();
  ctx.strokeStyle = left < 0.18 ? '#ff6a5a' : '#f2a65a';
  ctx.beginPath(); ctx.arc(cx, cy + 12, 24, Math.PI, Math.PI + Math.PI * left); ctx.stroke();
  const ang = Math.PI + Math.PI * (1 - left);
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(cx + Math.cos(ang) * 24, cy + 12 + Math.sin(ang) * 24, 5.5, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, `${Math.ceil(world.timeLeft)}s`, cx + 44, cy, { size: 17, color: '#f4ead8', weight: 700 });
  if (world.combo >= 2) {
    text(ctx, `Combo x${(1 + Math.min(world.combo, 5) * 0.06).toFixed(2)}`, 30, 86,
      { size: 15, color: '#ffc857', weight: 700 });
  }
}

function drawLog(ctx, world) {
  const x = W - 252, y = 12, w = 238;
  const rows = Math.min(5, Math.max(1, world.log.length));
  const h = 52 + rows * 37;
  panel(ctx, x, y, w, h, 0.8);
  text(ctx, 'Catch Log', x + 16, y + 22, { size: 17, color: '#ffe2a0', weight: 700 });
  text(ctx, `${world.landed} landed`, x + w - 16, y + 22, { size: 13, color: '#b8c9d9', align: 'right' });
  ctx.strokeStyle = 'rgba(255,200,87,0.3)';
  ctx.beginPath(); ctx.moveTo(x + 14, y + 38); ctx.lineTo(x + w - 14, y + 38); ctx.stroke();
  if (!world.log.length) {
    text(ctx, 'Nothing yet — cast!', x + 16, y + 62, { size: 14, color: '#93a8ba' });
    return;
  }
  world.log.slice(0, 5).forEach((entry, i) => {
    const ry = y + 60 + i * 37;
    const rarity = RARITIES[entry.rarity];
    drawFish(ctx, entry.species, x + 40, ry, 0.42, 1, world.time + i, 1);
    text(ctx, entry.species.name, x + 66, ry - 8, { size: 14.5, color: '#f4ead8', weight: 700 });
    text(ctx, `${rarity.label} · ${entry.weight.toFixed(1)} kg`, x + 66, ry + 10,
      { size: 12, color: rarity.color });
    text(ctx, `+${entry.value}`, x + w - 16, ry, { size: 15, color: '#ffc857', align: 'right', weight: 700 });
  });
}

function drawPowerBar(ctx, world) {
  const x = 440, y = H - 44, w = 400, h = 20;
  panel(ctx, x - 16, y - 34, w + 32, 66, 0.85);
  text(ctx, 'CAST POWER — release on the gold mark', x + w / 2, y - 16,
    { size: 13.5, color: '#ffe2a0', align: 'center', weight: 700 });
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#5fb6e8');
  grad.addColorStop(0.6, '#7fd08a');
  grad.addColorStop(1, '#ff6a5a');
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  rr(ctx, x, y, w, h, 9); ctx.fill();
  ctx.fillStyle = grad;
  if (world.power > 1) { rr(ctx, x, y, (w * world.power) / 100, h, 9); ctx.fill(); }
  const idealX = x + (w * world.idealPower()) / 100;
  ctx.fillStyle = '#ffc857';
  ctx.fillRect(idealX - 2.5, y - 6, 5, h + 12);
  ctx.beginPath();
  ctx.moveTo(idealX - 8, y - 14); ctx.lineTo(idealX + 8, y - 14); ctx.lineTo(idealX, y - 5);
  ctx.closePath(); ctx.fill();
}

function drawTension(ctx, world) {
  const x = 390, y = H - 52, w = 500, h = 22;
  panel(ctx, x - 16, y - 40, w + 32, 80, 0.88);
  const fish = world.hookedFish;
  const label = world.surgeState === 'surge' ? `${fish.species.name} IS SURGING — ease off!`
    : world.surgeState === 'telegraph' ? 'It is about to run…'
    : 'Hold SPACE / mouse to reel — keep tension in the green';
  const color = world.surgeState === 'surge' ? '#ff8a7a'
    : world.surgeState === 'telegraph' ? '#ffb84c' : '#cfe8e2';
  text(ctx, label, x + w / 2, y - 22, { size: 15, color, align: 'center', weight: 700 });
  // Zones: slack (blue) / green / strain (amber) / snap (red).
  const zones = [[0, 9, '#3a6ea8'], [9, 62, '#3f9e5f'], [62, 86, '#d98a2e'], [86, 100, '#c23b2e']];
  for (const [from, to, c] of zones) {
    ctx.fillStyle = c;
    ctx.fillRect(x + (w * from) / 100, y, (w * (to - from)) / 100, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  rr(ctx, x, y, w, h, 8); ctx.stroke();
  const nx = x + (w * world.tension) / 100;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(nx - 3, y - 7, 6, h + 14);
  ctx.beginPath();
  ctx.moveTo(nx - 9, y - 16); ctx.lineTo(nx + 9, y - 16); ctx.lineTo(nx, y - 6);
  ctx.closePath(); ctx.fill();
  text(ctx, 'SLACK', x + 4, y + h + 13, { size: 11, color: '#8ab6d9', weight: 700 });
  text(ctx, 'SNAP!', x + w - 4, y + h + 13, { size: 11, color: '#ff8a7a', align: 'right', weight: 700 });
  // Distance-to-pier ribbon above the gauge.
  const dx = x, dw = w;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  rr(ctx, dx, y - 38 + 26, dw, 0, 0); ctx.fill();
  text(ctx, `distance ${Math.max(0, Math.round(world.distance))} m`, x + w, y - 22,
    { size: 13, color: '#b8c9d9', align: 'right' });
  if (world.snapMeter > 0.05 || world.slackMeter > 0.05) {
    const danger = world.snapMeter > 0.05
      ? `LINE ABOUT TO SNAP ${(0.55 - world.snapMeter).toFixed(1)}`
      : `SHAKING FREE ${(1.15 - world.slackMeter).toFixed(1)}`;
    text(ctx, danger, x + w / 2, y - 58, { size: 17, color: '#ff6a5a', align: 'center', weight: 800 });
  }
}

function drawCaughtCard(ctx, world) {
  const entry = world.lastCatch;
  if (!entry) return;
  const sp = entry.species;
  const rarity = RARITIES[entry.rarity];
  const x = 452, y = 92, w = 376, h = 196;
  panel(ctx, x, y, w, h, 0.92);
  ctx.save();
  ctx.strokeStyle = rarity.color;
  ctx.lineWidth = 2.5;
  rr(ctx, x, y, w, h, 14); ctx.stroke();
  ctx.restore();
  text(ctx, entry.isBest ? '★ NEW BEST CATCH ★' : 'CAUGHT!', x + w / 2, y + 26,
    { size: 15, color: rarity.color, align: 'center', weight: 800 });
  drawFish(ctx, sp, x + w / 2, y + 82, 1.5, 1, world.time, 1, entry.rarity >= 2);
  text(ctx, sp.name, x + w / 2, y + 128, { size: 25, color: '#ffffff', align: 'center', weight: 700 });
  text(ctx, `${rarity.label} · ${entry.weight.toFixed(2)} kg · ${entry.zone}`, x + w / 2, y + 152,
    { size: 14.5, color: rarity.color, align: 'center' });
  text(ctx, `+${entry.value} coins`, x + w / 2, y + 176,
    { size: 18, color: '#ffc857', align: 'center', weight: 800 });
}

function drawPrompt(ctx, world) {
  const prompts = {
    aim: 'Move mouse / ← → to aim · HOLD Space to charge the cast',
    charging: '',
    flying: '',
    waiting: 'Wait for it… watch the bobber. A nibble is not a bite.',
    bite: 'NOW! Press Space / click to strike!',
    fight: '',
    caught: 'Space / click to cast again',
    banner: '',
  };
  const p = prompts[world.phase];
  if (!p) return;
  const urgent = world.phase === 'bite';
  const size = urgent ? 26 : 16;
  ctx.save();
  ctx.font = `700 ${size}px Georgia, serif`;
  const w = ctx.measureText(p).width + 44;
  panel(ctx, W / 2 - w / 2, H - (urgent ? 78 : 52), w, urgent ? 46 : 36, urgent ? 0.92 : 0.78);
  ctx.restore();
  text(ctx, p, W / 2, H - (urgent ? 55 : 34), {
    size, color: urgent ? '#ffc857' : '#e8f0e8', align: 'center', weight: 700,
  });
  if (urgent) {
    // Shrinking bite ring around the bobber + a big "!".
    const b = world.bobber;
    const frac = clamp((world.biteEndsAt - world.time) / world.stats.biteWindow, 0, 1);
    ctx.strokeStyle = '#ffc857';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(b.x, WATER_Y - 34, 15 + frac * 12, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
    text(ctx, '!', b.x, WATER_Y - 34, { size: 30, color: '#ffc857', align: 'center', weight: 800 });
  }
}

function drawBanner(ctx, world) {
  if (!world.banner) return;
  const remain = world.banner.until - world.time;
  const alpha = clamp(remain / 0.4, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '800 30px Georgia, serif';
  const w = ctx.measureText(world.banner.text).width + 56;
  panel(ctx, W / 2 - w / 2, 82, w, 50, 0.85);
  text(ctx, world.banner.text, W / 2, 107, {
    size: 30, color: world.banner.color, align: 'center', weight: 800,
  });
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(10, 16, 34, 0.42)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'MOONPOOL', W / 2, 108, { size: 74, color: '#fdf3d8', align: 'center', weight: 800 });
  text(ctx, 'A N G L E R', W / 2, 162, { size: 40, color: '#ffc857', align: 'center', weight: 700 });
  text(ctx, 'Five evenings. One lantern-lit cove. A quota to meet before dark.',
    W / 2, 202, { size: 18, color: '#d8e6ee', align: 'center' });
  const lines = [
    'Aim with the mouse or ← →.  Hold Space to charge, release on the gold mark.',
    'Strike the instant the bobber dives — perfect hooks build your combo.',
    'Reel in the green, ease off when the fish surges, and mind the snap.',
    'Sell the day in the catch log, upgrade at the dockside shop, chase the Tidewyrm.',
  ];
  panel(ctx, W / 2 - 392, 228, 784, 118, 0.82);
  lines.forEach((line, i) => {
    text(ctx, line, W / 2, 252 + i * 26, { size: 16.5, color: '#e8f0e8', align: 'center' });
  });
  const pulse = 0.75 + Math.sin(world.time * 3.2) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, 'Press Space or click to start Day 1', W / 2, 392,
    { size: 23, color: '#ffc857', align: 'center', weight: 800 });
  ctx.restore();
  text(ctx, 'P pause · M mute · H help · touch works too', W / 2, 428,
    { size: 14, color: '#93a8ba', align: 'center' });
}

const SHOP_ICONS = {
  rod(ctx, x, y) {
    ctx.strokeStyle = '#d8b078'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 22, y + 20);
    ctx.quadraticCurveTo(x + 2, y - 6, x + 26, y - 22); ctx.stroke();
    ctx.strokeStyle = 'rgba(245,245,235,0.8)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x + 26, y - 22); ctx.lineTo(x + 26, y + 8); ctx.stroke();
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath(); ctx.arc(x + 26, y + 12, 4.5, 0, Math.PI * 2); ctx.fill();
  },
  line(ctx, x, y) {
    ctx.strokeStyle = '#c8ccd4'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.ellipse(x, y - 8 + i * 9, 22 - i * 3, 7, 0, 0, Math.PI * 2); ctx.stroke();
    }
  },
  lure(ctx, x, y) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, 30);
    g.addColorStop(0, 'rgba(255,220,120,0.8)'); g.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffc857';
    ctx.beginPath(); ctx.ellipse(x, y, 17, 9, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a94a0'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(x + 8, y + 12, 8, 0.4, 2.8); ctx.stroke();
  },
  lantern(ctx, x, y) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, 34);
    g.addColorStop(0, 'rgba(255,196,96,0.85)'); g.addColorStop(1, 'rgba(255,196,96,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    rr(ctx, x - 11, y - 16, 22, 32, 5); ctx.fill();
    ctx.fillStyle = '#2c2018';
    ctx.fillRect(x - 14, y - 21, 28, 6);
    ctx.fillRect(x - 14, y + 15, 28, 5);
  },
};

function drawShop(ctx, world) {
  ctx.fillStyle = 'rgba(10, 16, 34, 0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 150, 52, W - 300, 356, 0.94);
  text(ctx, 'Dockside Shop', W / 2, 88, { size: 34, color: '#ffe2a0', align: 'center', weight: 800 });
  text(ctx, `Day ${world.day.day} quota met — ${world.earnedToday} coins earned, ${world.catchesToday} fish landed. You hold ● ${world.coins}.`,
    W / 2, 118, { size: 16, color: '#cfe0ea', align: 'center' });
  SHOP.forEach((track, i) => {
    const x = 186 + i * 232, y = 142, w = 216, h = 196;
    const level = world.upgrades[track.id];
    const maxed = level >= 3;
    const price = maxed ? null : track.prices[level];
    const afford = !maxed && world.coins >= price;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    rr(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = afford ? 'rgba(255,200,87,0.65)' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.6;
    rr(ctx, x, y, w, h, 12); ctx.stroke();
    ctx.restore();
    SHOP_ICONS[track.icon](ctx, x + w / 2, y + 42);
    text(ctx, track.name, x + w / 2, y + 82, { size: 18, color: '#ffffff', align: 'center', weight: 700 });
    text(ctx, track.levels[level], x + w / 2, y + 104, { size: 13.5, color: '#93c8b8', align: 'center' });
    // Level pips
    for (let p = 0; p < 3; p++) {
      ctx.fillStyle = p < level ? '#ffc857' : 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(x + w / 2 - 20 + p * 20, y + 124, 6, 0, Math.PI * 2); ctx.fill();
    }
    text(ctx, track.blurb, x + w / 2, y + 146, { size: 12.5, color: '#b8c9d9', align: 'center' });
    if (maxed) {
      text(ctx, 'MAXED', x + w / 2, y + 174, { size: 16, color: '#7fd08a', align: 'center', weight: 800 });
    } else {
      text(ctx, `[${i + 1}]  ● ${price} — ${track.levels[level + 1]}`,
        x + w / 2, y + 174, { size: 14, color: afford ? '#ffc857' : '#7a8a99', align: 'center', weight: 700 });
    }
  });
  const next = DAYS[world.dayIndex + 1];
  text(ctx, `Press Enter for Day ${next.day} — quota ${next.quota} coins. Keys 1–4 or click a card to buy.`,
    W / 2, 382, { size: 17, color: '#ffc857', align: 'center', weight: 700 });
}

function drawEnd(ctx, world) {
  ctx.fillStyle = 'rgba(10, 16, 34, 0.6)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 360, 74, 720, 322, 0.94);
  const won = world.screen === 'win';
  text(ctx, won ? 'The Cove Provides!' : 'The Light Went Out…', W / 2, 122,
    { size: 38, color: won ? '#ffc857' : '#e88a7a', align: 'center', weight: 800 });
  text(ctx, won
    ? 'Five quotas met. The Tidewyrm sends its regards.'
    : `Day ${world.day.day} quota was ${world.day.quota}; you earned ${world.earnedToday}.`,
  W / 2, 158, { size: 17, color: '#d8e6ee', align: 'center' });
  const rows = [
    ['Coins earned all season', `${world.totalEarned}`],
    ['Fish landed / hooked', `${world.landed} / ${world.hooked}`],
    ['Casts made', `${world.casts}`],
    ['Escaped or snapped', `${world.escaped}`],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, W / 2 - 250, 198 + i * 30, { size: 16, color: '#b8c9d9' });
    text(ctx, value, W / 2 + 250, 198 + i * 30, { size: 16, color: '#ffffff', align: 'right', weight: 700 });
  });
  if (world.bestCatch) {
    const b = world.bestCatch;
    drawFish(ctx, b.species, W / 2 - 190, 336, 0.9, 1, world.time, 1, b.rarity >= 2);
    text(ctx, `Best catch: ${b.species.name}, ${b.weight.toFixed(2)} kg — +${b.value} coins`,
      W / 2 + 40, 336, { size: 16.5, color: RARITIES[b.rarity].color, align: 'center', weight: 700 });
  }
  text(ctx, 'Press Space to fish a new season', W / 2, 372,
    { size: 18, color: '#ffc857', align: 'center', weight: 700 });
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(10, 16, 34, 0.66)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 380, 66, 760, 340, 0.95);
  text(ctx, 'How to fish Moonpool Cove', W / 2, 102, { size: 28, color: '#ffe2a0', align: 'center', weight: 800 });
  const lines = [
    ['Aim', 'Mouse or ← → picks the ripple ring. Shallows are safe, the Moon Deep is rich and strong.'],
    ['Cast', 'Hold Space / mouse: the power needle sweeps. Release on the gold mark for a perfect cast.'],
    ['Strike', 'A nibble dips the bobber. The real bite dives it with a "!": strike at once for a perfect hook.'],
    ['Fight', 'Hold to reel, release to ease. Green tension lands fish; red snaps lines; slack shakes hooks.'],
    ['Surges', 'The fish flashes a warning, then runs. Never reel through a surge.'],
    ['Season', 'Meet each evening\'s coin quota, upgrade in the shop, survive all five days.'],
  ];
  lines.forEach(([head, body], i) => {
    text(ctx, head, W / 2 - 336, 142 + i * 38, { size: 16, color: '#ffc857', weight: 800 });
    text(ctx, body, W / 2 - 250, 142 + i * 38, { size: 14.5, color: '#e8f0e8' });
  });
  text(ctx, 'H or Esc to close · P pause · M mute', W / 2, 380,
    { size: 15, color: '#93a8ba', align: 'center' });
}

export function render(ctx, world) {
  ctx.clearRect(0, 0, W, H);
  drawSky(ctx, world);
  drawWater(ctx, world);
  // Ambient fish under the surface (dimmer than the hooked one).
  for (const f of world.ambient) {
    drawFish(ctx, f.species, f.x, f.y, f.scale, f.dir, world.time + f.phase, 0.62);
  }
  // The hooked fish, bright and thrashing.
  if (world.hookedFish) {
    const fish = world.hookedFish;
    const thrash = world.surgeState === 'surge' ? Math.sin(world.time * 26) * 4 : 0;
    drawFish(ctx, fish.species, fish.x, fish.y + thrash, 1.12, fish.dir,
      world.time * 1.6, 1, fish.species.rarity >= 2);
    if (world.surgeState === 'telegraph') {
      text(ctx, '!', fish.x, fish.y - 44, { size: 30, color: '#ffb84c', align: 'center', weight: 800 });
    }
  }
  // Ripples
  for (const r of world.ripples) {
    const frac = r.age / 1.6;
    ctx.strokeStyle = `rgba(210,240,245,${0.55 * (1 - frac)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, WATER_Y + 3, (r.big ? 66 : 40) * frac + 6, ((r.big ? 66 : 40) * frac + 6) * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tip = drawPierAndAngler(ctx, world);
  if (world.screen === 'play' || world.screen === 'shop') drawLineAndBobber(ctx, world, tip);
  // Particles
  for (const p of world.particles) {
    const a = 1 - p.age / p.life;
    ctx.fillStyle = p.kind === 'spark'
      ? hexA(p.color || '#ffc857', a)
      : `rgba(205,238,248,${0.85 * a})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  // Floaters
  for (const f of world.floaters) {
    ctx.save();
    ctx.globalAlpha = 1 - f.age / 1.8;
    text(ctx, f.text, f.x, f.y, { size: 21, color: f.color, align: 'center', weight: 800 });
    ctx.restore();
  }

  if (world.screen === 'title') { drawTitle(ctx, world); return; }
  if (world.screen === 'shop') { drawShop(ctx, world); drawBanner(ctx, world); return; }
  if (world.screen === 'win' || world.screen === 'lose') { drawEnd(ctx, world); return; }

  drawHud(ctx, world);
  drawLog(ctx, world);
  if (world.phase === 'charging') drawPowerBar(ctx, world);
  if (world.phase === 'fight') drawTension(ctx, world);
  if (world.phase === 'caught') drawCaughtCard(ctx, world);
  drawPrompt(ctx, world);
  drawBanner(ctx, world);
  if (world.paused) {
    ctx.fillStyle = 'rgba(10,16,34,0.55)';
    ctx.fillRect(0, 0, W, H);
    text(ctx, 'Paused', W / 2, H / 2 - 16, { size: 44, color: '#fdf3d8', align: 'center', weight: 800 });
    text(ctx, 'P to resume', W / 2, H / 2 + 26, { size: 17, color: '#b8c9d9', align: 'center' });
  }
  if (world.showHelp) drawHelp(ctx);
}

function hexA(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

export { CAST_MIN_X, CAST_MAX_X };
